import json
import logging
import math
import re
from typing import Any, Dict, List, Tuple
import httpx
from fastapi import HTTPException

from app.core.config import get_settings
from app.schemas.all_schemas import AIAnalysisStructuredOutput

logger = logging.getLogger("briefready.ai")
GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta"
VERTEX_EXPRESS_API_BASE = "https://aiplatform.googleapis.com/v1/publishers/google"


def build_gemini_url(model: str, action: str, api_key: str) -> str:
    """Route AQ.* Vertex AI Express Mode keys to aiplatform.googleapis.com and AIza* keys to generativelanguage.googleapis.com."""
    if api_key.strip().startswith("AQ."):
        return f"{VERTEX_EXPRESS_API_BASE}/models/{model}:{action}"
    return f"{GEMINI_API_BASE}/models/{model}:{action}"


def _extract_json_block(text: str) -> Dict[str, Any]:
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    return json.loads(cleaned)


async def _call_gemini_json(prompt: str, system_instruction: str = "") -> Tuple[Dict[str, Any], str]:
    settings = get_settings()
    if not settings.is_gemini_configured:
        raise RuntimeError("GEMINI_API_KEY_MISSING")

    api_key = settings.GEMINI_API_KEY.strip()
    headers = {"x-goog-api-key": api_key}
    payload: Dict[str, Any] = {
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.25,
            "responseMimeType": "application/json",
        },
    }
    if system_instruction:
        payload["systemInstruction"] = {"parts": [{"text": system_instruction}]}

    models_to_try = [settings.GEMINI_MODEL]
    for fallback_model in ("gemini-2.5-flash", "gemini-2.0-flash"):
        if fallback_model not in models_to_try:
            models_to_try.append(fallback_model)

    async with httpx.AsyncClient(timeout=45.0) as client:
        resp = None
        for model_name in models_to_try:
            url = build_gemini_url(model_name, "generateContent", api_key)
            resp = await client.post(url, headers=headers, json=payload)
            if resp.status_code != 404:
                break
        assert resp is not None
        resp.raise_for_status()
        data = resp.json()

    candidates = data.get("candidates", [])
    if not candidates:
        raise ValueError("Gemini returned no candidates.")
    text = candidates[0]["content"]["parts"][0]["text"]
    return _extract_json_block(text), "gemini"


async def get_text_embedding(text: str) -> Tuple[List[float], str]:
    settings = get_settings()
    if settings.is_gemini_configured:
        api_key = settings.GEMINI_API_KEY.strip()
        url = build_gemini_url(settings.GEMINI_EMBEDDING_MODEL, "embedContent", api_key)
        payload = {
            "model": f"models/{settings.GEMINI_EMBEDDING_MODEL}",
            "content": {"parts": [{"text": text[:4000]}]},
        }
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                resp = await client.post(url, headers={"x-goog-api-key": api_key}, json=payload)
                resp.raise_for_status()
                values = resp.json().get("embedding", {}).get("values", [])
                if values:
                    return values, "gemini"
        except Exception:
            pass

    # Deterministic local bag-of-ngrams embedding fallback for Demo Mode
    tokens = re.findall(r"[a-z0-9]+", text.lower())
    vec = [0.0] * 64
    for tok in tokens:
        h = hash(tok) % 64
        vec[h] += 1.0
    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [round(v / norm, 5) for v in vec], "demo"


def cosine_similarity(a: List[float], b: List[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na == 0 or nb == 0:
        return 0.0
    return max(0.0, min(1.0, dot / (na * nb)))


def verify_quote_in_request(quote: str, original_text: str) -> bool:
    if not quote or not quote.strip() or not original_text:
        return False
    norm_q = re.sub(r"\s+", " ", quote.strip().lower())
    norm_orig = re.sub(r"\s+", " ", original_text.lower())
    return len(norm_q) >= 3 and norm_q in norm_orig


VAGUE_TERMS = {"modern", "fast", "quick", "quickly", "secure", "user-friendly", "intuitive", "scalable", "nice", "good", "clean"}


def _enforce_evidence_rules(output: AIAnalysisStructuredOutput, original_text: str) -> AIAnalysisStructuredOutput:
    for req in [*output.functional_requirements, *output.non_functional_requirements]:
        has_quote = verify_quote_in_request(req.original_quote, original_text)
        quote_words = set(re.findall(r"[a-z-]+", (req.original_quote or "").lower()))
        is_only_vague = bool(quote_words) and quote_words.issubset(VAGUE_TERMS)
        if has_quote and not is_only_vague:
            req.verification_status = "verified"
        elif has_quote and is_only_vague:
            req.verification_status = "verified"
            if req.classification == "confirmed":
                req.classification = "unclear"
                req.ai_rationale = (
                    f"{req.ai_rationale} [Flagged: Supporting quote uses vague term(s) requiring clarification.]"
                ).strip()
        else:
            req.verification_status = "unsupported"
            if req.classification == "confirmed":
                req.classification = "unclear"
                req.ai_rationale = (
                    f"{req.ai_rationale} [Flagged: No verbatim supporting quote found in original request.]"
                ).strip()
    return output


async def analyze_project_request(
    project_title: str,
    category: str,
    target_audience: str,
    raw_text: str,
    objectives: str = "",
) -> Tuple[AIAnalysisStructuredOutput, str]:
    prompt = f"""
Analyze the following client project request and extract structured software requirements.
Never invent confirmed facts; classify ambiguous items as 'unclear' and critical unstated items as 'missing'.

Project Title: {project_title}
Category: {category}
Target Audience: {target_audience}
Stated Objectives: {objectives}

Client Request:
\"\"\"
{raw_text[:12000]}
\"\"\"

Return JSON matching this schema:
{{
  "objectives": ["string"],
  "functional_requirements": [
    {{"title": "string", "description": "string", "req_type": "functional", "classification": "confirmed|unclear|missing", "priority": "critical|high|medium|low", "ai_rationale": "string", "original_quote": "exact verbatim substring from Client Request or empty string if missing", "confidence_score": 0.85}}
  ],
  "non_functional_requirements": [
    {{"title": "string", "description": "string", "req_type": "non_functional", "classification": "confirmed|unclear|missing", "priority": "high|medium|low", "ai_rationale": "string", "original_quote": "exact verbatim substring from Client Request or empty string if missing", "confidence_score": 0.75}}
  ],
  "user_roles": ["string"],
  "modules": ["string"],
  "constraints": ["string"],
  "dependencies": ["string"],
  "technical_expectations": ["string"],
  "security_needs": ["string"],
  "deliverables": ["string"],
  "missing_areas": ["string"],
  "clarification_questions": [
    {{"question_text": "string", "context_reason": "string", "category": "scope|security|ux|integration|timeline", "priority": "critical|important|optional"}}
  ]
}}
"""
    try:
        raw_json, mode = await _call_gemini_json(
            prompt,
            system_instruction="You are a senior software requirements analyst. Output strictly valid JSON. Include exact verbatim quotes from the Client Request in original_quote.",
        )
        # Normalize clarification_questions if Gemini returns plain strings
        cqs = raw_json.get("clarification_questions", [])
        if isinstance(cqs, list):
            raw_json["clarification_questions"] = [
                q if isinstance(q, dict) else {"question_text": str(q), "context_reason": "", "category": "scope", "priority": "important"}
                for q in cqs
            ]
        parsed = AIAnalysisStructuredOutput.model_validate(raw_json)
        return _enforce_evidence_rules(parsed, raw_text), mode
    except Exception as exc:
        if get_settings().is_gemini_configured:
            logger.error("Gemini analyze_project_request failed: %s", exc)
            raise HTTPException(
                status_code=502,
                detail=f"Gemini AI analysis failed: {exc}. Check GEMINI_API_KEY, model availability, or quota.",
            )
        logger.info("GEMINI_API_KEY not configured; using clearly labelled Demo Mode.")
        # Clearly labelled Demo Mode deterministic extraction using verbatim quotes from raw_text
        sentences = [s.strip() for s in re.split(r"[.\n;]+", raw_text) if len(s.strip()) > 10]
        func_reqs = []
        for idx, s in enumerate(sentences[:6]):
            is_clear = len(s.split()) >= 6 and not any(w in s.lower() for w in ["maybe", "etc", "tbd", "something", "somehow", "modern", "quickly"])
            func_reqs.append({
                "title": f"Requirement {idx + 1}: {s[:52].strip()}",
                "description": s,
                "req_type": "functional",
                "classification": "confirmed" if is_clear else "unclear",
                "priority": "high" if idx < 2 else "medium",
                "ai_rationale": "Demo Mode: Extracted directly from client request text.",
                "original_quote": s,
                "confidence_score": 0.9 if is_clear else 0.55,
            })
        if not func_reqs:
            func_reqs.append({
                "title": f"Core {project_title} Workflow",
                "description": raw_text[:300],
                "req_type": "functional",
                "classification": "unclear",
                "priority": "high",
                "ai_rationale": "Demo Mode: Request is brief and needs structured elaboration.",
                "original_quote": raw_text[:120].strip(),
                "confidence_score": 0.5,
            })

        non_func = [
            {
                "title": "Authentication & Role-Based Access Control",
                "description": "Ensure users only access authorized project resources.",
                "req_type": "security",
                "classification": "missing" if "auth" not in raw_text.lower() else "confirmed",
                "priority": "high",
                "ai_rationale": "Demo Mode: Security expectations must be explicitly confirmed.",
                "original_quote": "auth" if "auth" in raw_text.lower() else "",
                "confidence_score": 0.4,
            },
            {
                "title": "Performance & Responsiveness",
                "description": "Define expected page load times, concurrent users, and mobile responsiveness.",
                "req_type": "non_functional",
                "classification": "missing",
                "priority": "medium",
                "ai_rationale": "Demo Mode: Non-functional SLAs were not explicitly specified.",
                "original_quote": "",
                "confidence_score": 0.35,
            },
        ]

        obj_list = [o.strip() for o in re.split(r"[\n;]+", objectives) if o.strip()] if objectives else [
            f"Deliver a reliable {category.lower()} solution for {target_audience or 'target users'}."
        ]

        questions = [
            {
                "question_text": "What user roles and permission levels are required at launch?",
                "context_reason": "Role boundaries determine authentication and authorization rules.",
                "category": "security",
                "priority": "critical",
            },
            {
                "question_text": "Are there third-party integrations (payments, email, CRM, or SSO) needed in Phase 1?",
                "context_reason": "External integrations significantly affect timeline and effort.",
                "category": "integration",
                "priority": "important",
            },
            {
                "question_text": "Are there secondary visual preferences or micro-animations you prefer?",
                "context_reason": "Helps polish UI details after core scope is locked.",
                "category": "ux",
                "priority": "optional",
            },
        ]

        demo_out = AIAnalysisStructuredOutput(
            objectives=obj_list,
            functional_requirements=func_reqs,
            non_functional_requirements=non_func,
            user_roles=["Administrator", "Standard User", "Client Reviewer"],
            modules=["Authentication & Profiles", "Core Workflow Engine", "Reporting & Exports"],
            constraints=["Must respect stated budget and target deadline"],
            dependencies=["Database hosting", "Email/notification provider"],
            technical_expectations=[f"Modern responsive {category} architecture"],
            security_needs=["HTTPS encryption", "Role-based access control", "Input validation"],
            deliverables=["Working web application", "Project brief PDF", "Deployment documentation"],
            missing_areas=["Exact SLA targets", "Third-party API credentials", "Data retention policy"],
            clarification_questions=questions,
        )
        return _enforce_evidence_rules(demo_out, raw_text), "demo"


async def generate_brief_content(
    project_title: str,
    category: str,
    target_audience: str,
    confirmed_reqs: List[str],
    unclear_reqs: List[str],
    answered_qa: List[Dict[str, str]],
) -> Tuple[Dict[str, Any], str]:
    prompt = f"""
Generate a comprehensive, professional Project Brief in JSON for:
Title: {project_title}
Category: {category}
Target Audience: {target_audience}
Confirmed Requirements: {json.dumps(confirmed_reqs)}
Unclear Requirements (flag as assumptions/open): {json.dumps(unclear_reqs)}
Answered Client Q&A: {json.dumps(answered_qa)}

Return JSON with keys:
executive_summary (string), problem_statement (string), objectives (list[str]), scope (string),
functional_requirements (list[str]), non_functional_requirements (list[str]), user_roles (list[str]),
modules (list[str]), technology_suggestions (list[str]), assumptions (list[str]),
constraints (list[str]), risks (list[str]), deliverables (list[str]), acceptance_criteria (list[str]).
"""
    try:
        data, mode = await _call_gemini_json(prompt, "You are a principal software architect writing a client-ready project brief.")
        return data, mode
    except Exception as exc:
        if get_settings().is_gemini_configured:
            logger.error("Gemini generate_brief_content failed: %s", exc)
            raise HTTPException(status_code=502, detail=f"Gemini brief generation failed: {exc}")
        return {
            "executive_summary": f"{project_title} is a {category} initiative designed for {target_audience or 'end users'}. This brief consolidates {len(confirmed_reqs)} confirmed requirements and {len(answered_qa)} client clarifications into an actionable delivery baseline (Demo Mode).",
            "problem_statement": f"Stakeholders need a structured, reliable {category.lower()} platform that eliminates manual handoffs and ensures predictable delivery.",
            "objectives": [
                f"Deliver core {project_title} capabilities on schedule.",
                "Maintain clear requirement traceability from discovery to handover.",
                "Ensure secure, accessible user workflows across desktop and mobile.",
            ],
            "scope": "Includes discovery-confirmed modules, role-based access, core user workflows, documentation, and deployment readiness. Items marked unclear remain out of baseline until approved.",
            "functional_requirements": confirmed_reqs or ["Core user registration, workspace management, and primary workflow execution."],
            "non_functional_requirements": [
                "Sub-2s standard page load times on broadband connections.",
                "HTTPS/TLS transport encryption and role-based access control.",
                "Responsive UI supporting desktop, tablet, and mobile viewports.",
            ],
            "user_roles": ["Project Owner", "Team Collaborator", "Client Reviewer"],
            "modules": ["Identity & Access", "Core Application Workspace", "Notifications & Audit Trail"],
            "technology_suggestions": ["React + TypeScript + Tailwind CSS", "FastAPI (Python) REST API", "PostgreSQL (Supabase)"],
            "assumptions": [
                *(f"Pending clarification: {u}" for u in unclear_reqs[:4]),
                "Client will provide timely feedback during review milestones.",
            ],
            "constraints": ["Scope changes require formal change-proposal approval."],
            "risks": ["Unresolved third-party integration details may impact schedule.", "Scope creep without baseline sign-off."],
            "deliverables": ["Production web application", "Approved Project Brief PDF", "Source repository & deployment guide"],
            "acceptance_criteria": [
                "All confirmed functional requirements pass end-to-end verification.",
                "Client signs off on the final brief and milestone deliverables.",
            ],
        }, "demo"


async def analyze_scope_change_ai(
    baseline_reqs: List[str],
    new_request_text: str,
) -> Tuple[Dict[str, Any], str]:
    prompt = f"""
Compare the new client request against the approved baseline requirements.
Baseline Requirements: {json.dumps(baseline_reqs)}
New Client Request: \"\"\"{new_request_text}\"\"\"

Return JSON with:
new_requirements (list[str]), modified_requirements (list[str]), removed_requirements (list[str]),
duplicate_requirements (list[str]), conflicts (list[str]),
timeline_impact (string), budget_impact (string), effort_impact (string), dependency_impact (string),
change_proposal (string).
"""
    try:
        return await _call_gemini_json(prompt, "You are a technical project manager evaluating scope changes.")
    except Exception as exc:
        if get_settings().is_gemini_configured:
            logger.error("Gemini analyze_scope_change_ai failed: %s", exc)
            raise HTTPException(status_code=502, detail=f"Gemini scope analysis failed: {exc}")
        sentences = [s.strip() for s in re.split(r"[.\n]+", new_request_text) if len(s.strip()) > 8]
        baseline_lower = " ".join(baseline_reqs).lower()
        new_items, dup_items = [], []
        for s in sentences:
            words = set(re.findall(r"[a-z]{4,}", s.lower()))
            overlap = sum(1 for w in words if w in baseline_lower)
            if words and overlap / len(words) > 0.6:
                dup_items.append(s)
            else:
                new_items.append(s)
        if not new_items and not dup_items:
            new_items = [new_request_text[:200]]

        return {
            "new_requirements": new_items,
            "modified_requirements": [],
            "removed_requirements": [],
            "duplicate_requirements": dup_items,
            "conflicts": ["Potential schedule shift if added to current sprint without reprioritizing."] if new_items else [],
            "timeline_impact": f"Estimated +{max(3, len(new_items) * 4)} business days if approved into current phase.",
            "budget_impact": f"Approximate +{max(12, len(new_items) * 16)} engineering hours.",
            "effort_impact": "Requires backend schema update, API endpoint, UI integration, and QA tests.",
            "dependency_impact": "Depends on existing authentication and project baseline.",
            "change_proposal": f"Demo Mode Change Proposal: Add {len(new_items)} new item(s) to scope. Requires explicit client approval before updating the approved baseline.",
        }, "demo"


async def analyze_meeting_transcript_ai(title: str, transcript: str) -> Tuple[Dict[str, Any], str]:
    prompt = f"""
Analyze this client meeting transcript and extract structured items.
Meeting Title: {title}
Transcript: \"\"\"{transcript[:12000]}\"\"\"

Return JSON with:
summary (string),
decisions (list[str]),
new_requirements (list[str]),
pending_questions (list[str]),
action_items (list[{{"description": "string", "owner_name": "string"}}]).
"""
    try:
        return await _call_gemini_json(prompt, "You are an expert technical product manager summarizing a client meeting.")
    except Exception as exc:
        if get_settings().is_gemini_configured:
            logger.error("Gemini analyze_meeting_transcript_ai failed: %s", exc)
            raise HTTPException(status_code=502, detail=f"Gemini meeting analysis failed: {exc}")
        lines = [l.strip() for l in transcript.splitlines() if len(l.strip()) > 10]
        return {
            "summary": f"Demo Mode summary for '{title}': Reviewed project priorities across {len(lines)} discussion points.",
            "decisions": lines[:2] if lines else ["Proceed with current milestone plan."],
            "new_requirements": [l for l in lines if any(k in l.lower() for k in ["need", "want", "add", "should", "must"])][:4],
            "pending_questions": [l for l in lines if "?" in l][:4] or ["Confirm final sign-off date with stakeholders."],
            "action_items": [
                {"description": f"Follow up on: {lines[0][:90]}" if lines else "Send meeting recap to client", "owner_name": "Project Lead"},
                {"description": "Update project brief with confirmed decisions", "owner_name": "Product Analyst"},
            ],
        }, "demo"


async def generate_learning_roadmap_ai(
    project_title: str,
    category: str,
    skill_level: str,
    requirements: List[str],
) -> Tuple[List[Dict[str, Any]], str]:
    prompt = f"""
Create a practical 12-step project-specific learning roadmap for building '{project_title}' ({category}) at '{skill_level}' level.
Actual Project Requirements: {json.dumps(requirements[:15])}

The 12 steps MUST cover:
1. Project understanding
2. Technology selection
3. Environment setup
4. Installation commands
5. Folder structure
6. Frontend development
7. Backend development
8. Database design
9. API integration
10. AI integration
11. Testing
12. Deployment

Return JSON:
{{"steps": [
  {{
    "step_number": 1,
    "title": "string",
    "explanation": "beginner-friendly explanation tailored to this project",
    "commands": ["terminal command"],
    "code_example": "practical snippet",
    "resources": ["resource title or doc topic"],
    "troubleshooting": "common pitfall and fix"
  }}
]}}
"""
    try:
        data, mode = await _call_gemini_json(prompt, "You are a senior engineering mentor creating a hands-on project guide.")
        return data.get("steps", []), mode
    except Exception as exc:
        if get_settings().is_gemini_configured:
            logger.error("Gemini generate_learning_roadmap_ai failed: %s", exc)
            raise HTTPException(status_code=502, detail=f"Gemini learning guide generation failed: {exc}")
        req_preview = requirements[0] if requirements else f"core {project_title} workflow"
        titles = [
            "Project Understanding",
            "Technology Selection",
            "Environment Setup",
            "Installation Commands",
            "Folder Structure",
            "Frontend Development",
            "Backend Development",
            "Database Design",
            "API Integration",
            "AI Integration",
            "Testing",
            "Deployment",
        ]
        steps = []
        for i, t in enumerate(titles, start=1):
            steps.append({
                "step_number": i,
                "title": t,
                "explanation": f"Demo Mode ({skill_level}): Step {i} ({t}) tailored for '{project_title}' ({category}), focusing on: {req_preview[:100]}.",
                "commands": [
                    "git status" if i == 1 else
                    "node --version && python --version" if i == 3 else
                    "npm install && pip install -r requirements.txt" if i == 4 else
                    "pytest" if i == 11 else
                    "npm run build"
                ],
                "code_example": f"// {t} starter pattern for {project_title}\n// Implement {req_preview[:60]}",
                "resources": [f"Official documentation for {t}"],
                "troubleshooting": f"Verify environment variables and dependencies before completing {t}.",
            })
        return steps, "demo"


async def answer_learning_doubt_ai(project_title: str, step_title: str, question: str) -> Tuple[str, str]:
    settings = get_settings()
    if settings.is_gemini_configured:
        url = f"{GEMINI_API_BASE}/models/{settings.GEMINI_MODEL}:generateContent?key={settings.GEMINI_API_KEY}"
        payload = {
            "contents": [{"role": "user", "parts": [{"text": f"Project: {project_title}\nStep: {step_title}\nQuestion: {question}\nProvide a clear, practical, beginner-friendly answer with a brief example."}]}],
            "generationConfig": {"temperature": 0.3},
        }
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                resp = await client.post(url, json=payload)
                resp.raise_for_status()
                return resp.json()["candidates"][0]["content"]["parts"][0]["text"], "gemini"
        except Exception:
            pass

    return (
        f"[Demo Mode AI Mentor] Regarding '{step_title or project_title}':\n"
        f"Your question: \"{question}\"\n\n"
        f"1. Start by checking the project brief and database schema for '{project_title}'.\n"
        f"2. Break the task into small testable units (schema -> API route -> UI component).\n"
        f"3. Configure GEMINI_API_KEY in backend/.env for live contextual Gemini mentorship."
    ), "demo"
