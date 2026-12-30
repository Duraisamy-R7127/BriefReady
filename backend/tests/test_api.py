import os
import tempfile
import pytest
from fastapi.testclient import TestClient

# Use an isolated temporary SQLite database for tests
_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db.name}"
os.environ["RATE_LIMIT_PER_MINUTE"] = "500"
os.environ["GEMINI_API_KEY"] = ""

from app.main import app  # noqa: E402
from app.core.rate_limit import rate_limiter  # noqa: E402

client = TestClient(app)


def _register_and_login(email: str, name: str = "Test User", role: str = "developer") -> dict:
    res = client.post(
        "/api/auth/register",
        json={
            "email": email,
            "password": "Password123!",
            "full_name": name,
            "role": role,
            "company": "Test Studio",
            "job_title": "Architect",
        },
    )
    assert res.status_code == 201, res.text
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_health_and_config():
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "healthy"


def test_full_project_lifecycle_and_authorization():
    # 1. Register Owner & Unauthorized Peer
    owner_headers = _register_and_login("owner@example.com", "Owner User")
    peer_headers = _register_and_login("peer@example.com", "Peer User")

    # 2. Create Project
    proj_res = client.post(
        "/api/projects",
        headers=owner_headers,
        json={
            "title": "Clinic Booking SaaS",
            "category": "Web Application",
            "target_audience": "Patients and Doctors",
            "client_name": "Acme Clinic",
            "client_email": "client@example.com",
            "description": "Online appointment and telehealth platform.",
        },
    )
    assert proj_res.status_code == 201
    project_id = proj_res.json()["id"]

    # 3. Authorization check: Peer cannot access Owner's project
    forbid_res = client.get(f"/api/projects/{project_id}", headers=peer_headers)
    assert forbid_res.status_code == 403

    # 4. Submit Request & Run AI Analysis
    analysis_res = client.post(
        f"/api/analysis/{project_id}/submit",
        headers=owner_headers,
        data={
            "raw_text": "We need patient registration, doctor calendar scheduling, and video consultation links. Payment rules are TBD.",
            "objectives": "Reduce no-shows by 30%",
            "source_type": "text",
            "run_analysis": "true",
        },
    )
    assert analysis_res.status_code == 201
    assert analysis_res.json()["requirements_created"] >= 1

    # 5. Requirement Classification Update
    reqs = client.get(f"/api/requirements/{project_id}", headers=owner_headers).json()
    assert len(reqs) >= 1
    first_req_id = reqs[0]["id"]
    upd_req = client.patch(
        f"/api/requirements/{project_id}/{first_req_id}",
        headers=owner_headers,
        json={"classification": "confirmed"},
    )
    assert upd_req.status_code == 200
    assert upd_req.json()["is_confirmed_by_human"] is True

    # 6. Client Questions & Response
    qs = client.get(f"/api/questions/{project_id}", headers=owner_headers).json()
    assert len(qs) >= 1
    q_id = qs[0]["id"]
    ans_res = client.post(
        f"/api/questions/{project_id}/{q_id}/responses",
        headers=owner_headers,
        json={"responder_name": "Acme Client", "response_text": "Use Stripe for copay collection."},
    )
    assert ans_res.status_code == 201

    # 7. Generate & Update Brief
    brief_res = client.post(f"/api/briefs/{project_id}/generate", headers=owner_headers)
    assert brief_res.status_code == 201
    assert brief_res.json()["brief"]["current_version"] == 1

    # 8. Client Approval Workflow (Create Link -> Public Comment -> Public Approve)
    appr_res = client.post(
        f"/api/approvals/{project_id}",
        headers=owner_headers,
        json={"reviewer_name": "Acme Client", "reviewer_email": "client@example.com"},
    )
    assert appr_res.status_code == 201
    share_token = appr_res.json()["share_token"]

    pub_comment = client.post(
        f"/api/approvals/public/{share_token}/comments",
        json={"author_name": "Acme Client", "comment_text": "Looks solid!"},
    )
    assert pub_comment.status_code == 201

    pub_decide = client.post(
        f"/api/approvals/public/{share_token}/decision",
        json={"status": "approved", "reviewer_name": "Acme Client", "decision_note": "Approved for build"},
    )
    assert pub_decide.status_code == 200
    assert pub_decide.json()["status"] == "approved"

    # 9. Planning & Tasks
    plan_res = client.post(f"/api/planning/{project_id}/generate", headers=owner_headers)
    assert plan_res.status_code == 201
    tasks = client.get(f"/api/tasks/{project_id}", headers=owner_headers).json()
    assert len(tasks) >= 1
    t_upd = client.patch(
        f"/api/tasks/{project_id}/{tasks[0]['id']}",
        headers=owner_headers,
        json={"status": "completed"},
    )
    assert t_upd.status_code == 200
    assert t_upd.json()["progress_percent"] == 100

    # 10. Scope Change Comparison
    sc_res = client.post(
        f"/api/scope-changes/{project_id}/analyze",
        headers=owner_headers,
        json={"new_request_text": "Also add an insurance claim OCR scanner mobile module."},
    )
    assert sc_res.status_code == 201
    assert sc_res.json()["approval_status"] == "pending_client_approval"

    # 11. Budget Calculation
    bud_res = client.post(
        f"/api/budget/{project_id}/estimate",
        headers=owner_headers,
        json={"complexity": "medium", "integration_count": 2, "team_size": 2, "hourly_rate": 70},
    )
    assert bud_res.status_code == 201
    assert bud_res.json()["total_estimated_cost"] > 0

    # 12. Meeting Assistant, Similarity, Learning Guide, Final Submission
    meet_res = client.post(
        f"/api/meetings/{project_id}",
        headers=owner_headers,
        json={"title": "Kickoff", "transcript_text": "We decided to launch MVP in 4 weeks. We must add SMS reminders."},
    )
    assert meet_res.status_code == 201

    sim_res = client.post(f"/api/similarity/{project_id}/scan", headers=owner_headers)
    assert sim_res.status_code == 200

    learn_res = client.post(
        f"/api/learning/{project_id}/generate",
        headers=owner_headers,
        json={"skill_level": "beginner"},
    )
    assert learn_res.status_code == 201
    assert len(learn_res.json()["roadmap"]["steps"]) == 12

    sub_bad = client.put(
        f"/api/submissions/{project_id}",
        headers=owner_headers,
        json={"live_website_url": "not-a-valid-url"},
    )
    assert sub_bad.status_code == 400

    sub_ok = client.put(
        f"/api/submissions/{project_id}",
        headers=owner_headers,
        json={
            "live_website_url": "https://clinic-demo.vercel.app",
            "github_repo_url": "https://github.com/acme/clinic-saas",
            "submission_notes": "Ready for handover.",
        },
    )
    assert sub_ok.status_code == 200

    # 13. Dashboard reflects real DB counts (project is in FINAL_REVIEW until client accepts)
    dash = client.get("/api/projects/dashboard/summary", headers=owner_headers).json()
    assert dash["total_projects"] == 1
    assert dash["active_projects"] == 1

    # 14. Workspace Activity History
    act_res = client.get("/api/workspace/activity", headers=owner_headers)
    assert act_res.status_code == 200
    assert len(act_res.json()) >= 5
    peer_act = client.get(f"/api/workspace/activity?project_id={project_id}", headers=peer_headers)
    assert peer_act.status_code == 403

    # 15. Help & Support Request Persistence
    sup_res = client.post(
        "/api/workspace/support",
        headers=owner_headers,
        json={"subject": "PDF question", "category": "general", "message": "How do I customize the brief header?"},
    )
    assert sup_res.status_code == 201
    sup_list = client.get("/api/workspace/support", headers=owner_headers).json()
    assert len(sup_list) == 1

    # 16. Team Management & Permissions
    inv_existing = client.post(
        f"/api/workspace/teams/{project_id}/invite",
        headers=owner_headers,
        json={"email": "peer@example.com", "role": "developer"},
    )
    assert inv_existing.status_code == 201
    assert inv_existing.json()["status"] == "added_existing_user"

    # Peer can now access the project as a developer, but cannot invite others (owner-only)
    assert client.get(f"/api/projects/{project_id}", headers=peer_headers).status_code == 200
    assert (
        client.post(
            f"/api/workspace/teams/{project_id}/invite",
            headers=peer_headers,
            json={"email": "newdev@example.com", "role": "viewer"},
        ).status_code
        == 403
    )

    # Pending invitation for unregistered email
    inv_new = client.post(
        f"/api/workspace/teams/{project_id}/invite",
        headers=owner_headers,
        json={"email": "future_client@example.com", "role": "client"},
    )
    assert inv_new.status_code == 201
    assert inv_new.json()["status"] == "invitation_created"

    # 17. Profile Update & Password Change
    prof_upd = client.patch(
        "/api/auth/me",
        headers=owner_headers,
        json={"full_name": "Updated Owner", "email": "owner2@example.com"},
    )
    assert prof_upd.status_code == 200
    assert prof_upd.json()["email"] == "owner2@example.com"

    pw_bad = client.post(
        "/api/auth/change-password",
        headers=owner_headers,
        json={"current_password": "WrongPassword", "new_password": "NewPassword123!"},
    )
    assert pw_bad.status_code == 400

    pw_ok = client.post(
        "/api/auth/change-password",
        headers=owner_headers,
        json={"current_password": "Password123!", "new_password": "NewPassword123!"},
    )
    assert pw_ok.status_code == 200


def test_rbac_client_and_developer_portal_workflow():
    rate_limiter._hits.clear()
    client_headers = _register_and_login("client_rbac@example.com", "Client One", role="client")
    dev1_headers = _register_and_login("dev1_rbac@example.com", "Dev One", role="developer")
    dev2_headers = _register_and_login("dev2_rbac@example.com", "Dev Two", role="developer")

    # Client cannot access Developer Dashboard
    assert client.get("/api/developer/dashboard", headers=client_headers).status_code == 403

    # Client creates an open project
    c_proj = client.post(
        "/api/projects",
        headers=client_headers,
        json={
            "title": "Client Open Marketplace App",
            "category": "Web Application",
            "description": "Needs React and FastAPI",
            "is_open_for_developers": True,
            "estimated_budget": 5000,
        },
    )
    assert c_proj.status_code == 201
    p_id = c_proj.json()["id"]

    # Client cannot generate developer brief or log developer tasks directly
    assert client.post(f"/api/briefs/{p_id}/generate", headers=client_headers).status_code == 403
    assert client.post(f"/api/tasks/{p_id}", headers=client_headers, json={"title": "Test"}).status_code == 403

    # Developer 1 discovers project & expresses interest
    avail = client.get("/api/developer/available-projects", headers=dev1_headers).json()
    assert any(p["id"] == p_id for p in avail)
    assert client.post(f"/api/developer/available-projects/{p_id}/interest", headers=dev1_headers, json={"note": "Ready"}).status_code == 200

    # Developer 1 accepts project exclusively
    acc = client.post(f"/api/developer/available-projects/{p_id}/accept", headers=dev1_headers, json={"note": "Accepted"})
    assert acc.status_code == 200

    # Developer 2 cannot accept the same already-assigned project
    acc2 = client.post(f"/api/developer/available-projects/{p_id}/accept", headers=dev2_headers, json={"note": "Me too"})
    assert acc2.status_code == 409

    # Development modules are blocked before brief approval (400)
    assert client.post(f"/api/planning/{p_id}/start-development", headers=dev1_headers).status_code == 400
    assert client.post(f"/api/planning/{p_id}/generate", headers=dev1_headers).status_code == 400
    assert client.post(f"/api/tasks/{p_id}", headers=dev1_headers, json={"title": "Blocked task"}).status_code == 400

    # Client cannot run AI analysis or start development
    assert (
        client.post(
            f"/api/analysis/{p_id}/submit",
            headers=client_headers,
            data={"raw_text": "Attempt client AI run", "run_analysis": "true"},
        ).status_code
        == 403
    )
    assert client.post(f"/api/planning/{p_id}/start-development", headers=client_headers).status_code == 403

    # Developer runs AI analysis -> creates clarification questions
    assert (
        client.post(
            f"/api/analysis/{p_id}/submit",
            headers=dev1_headers,
            data={"raw_text": "Build marketplace with React and FastAPI.", "run_analysis": "true"},
        ).status_code
        == 201
    )

    # Developer generates brief & sends for approval
    assert client.post(f"/api/briefs/{p_id}/generate", headers=dev1_headers).status_code == 201
    assert client.post(f"/api/approvals/{p_id}", headers=dev1_headers, json={}).status_code == 201

    # Client requests revisions first
    rev_res = client.post(
        f"/api/approvals/{p_id}/client-decision",
        headers=client_headers,
        json={"status": "changes_requested", "reviewer_name": "Client One", "decision_note": "Add Stripe details"},
    )
    assert rev_res.status_code == 200
    assert client.get(f"/api/projects/{p_id}", headers=client_headers).json()["status"] == "REVISION_REQUESTED"

    # Client cannot approve while open clarification questions remain
    assert (
        client.post(
            f"/api/approvals/{p_id}/client-decision",
            headers=client_headers,
            json={"status": "approved", "reviewer_name": "Client One"},
        ).status_code
        == 400
    )

    # Client answers all open clarification questions
    open_qs = client.get(f"/api/questions/{p_id}", headers=client_headers).json()
    for q in open_qs:
        assert (
            client.post(
                f"/api/questions/{p_id}/{q['id']}/responses",
                headers=client_headers,
                json={"responder_name": "Client One", "response_text": "Confirmed requirement."},
            ).status_code
            == 201
        )

    # Developer revises brief (v2) and resubmits for approval -> Client approves
    assert client.put(f"/api/briefs/{p_id}", headers=dev1_headers, json={"scope": "Updated with Stripe", "change_note": "Addressed revision"}).status_code == 200
    assert client.post(f"/api/approvals/{p_id}", headers=dev1_headers, json={}).status_code == 201
    assert (
        client.post(
            f"/api/approvals/{p_id}/client-decision",
            headers=client_headers,
            json={"status": "approved", "reviewer_name": "Client One", "decision_note": "Approved!"},
        ).status_code
        == 200
    )

    # Duplicate approval is prevented (409 Conflict)
    dup_appr = client.post(
        f"/api/approvals/{p_id}/client-decision",
        headers=client_headers,
        json={"status": "approved", "reviewer_name": "Client One", "decision_note": "Duplicate"},
    )
    assert dup_appr.status_code == 409

    # Progress overview reflects Approved status, 0% initial progress, and Developer details
    prog_ov = client.get(f"/api/projects/{p_id}/progress-overview", headers=client_headers)
    assert prog_ov.status_code == 200
    ov_data = prog_ov.json()
    assert ov_data["project"]["status"] == "APPROVED"
    assert ov_data["project"]["progress_percent"] == 0
    assert ov_data["developer"]["email"] == "dev1_rbac@example.com"
    assert ov_data["latest_approval"]["status"] == "approved"

    # Now Developer can start development, plan, log time & view report
    assert client.post(f"/api/planning/{p_id}/start-development", headers=dev1_headers).status_code == 200
    assert client.post(f"/api/planning/{p_id}/generate", headers=dev1_headers).status_code == 201
    t_log = client.post(f"/api/developer/time-entries/{p_id}", headers=dev1_headers, json={"hours": 3.5, "description": "Architecture"})
    assert t_log.status_code == 201
    rep = client.get(f"/api/developer/reports/{p_id}", headers=dev1_headers)
    assert rep.status_code == 200
    assert rep.json()["total_logged_hours"] == 3.5

    # Developer proposes scope change; Developer cannot self-approve (403); Client approves
    sc_prop = client.post(f"/api/scope-changes/{p_id}/analyze", headers=dev1_headers, json={"new_request_text": "Add Apple Pay support."})
    assert sc_prop.status_code == 201
    sc_id = sc_prop.json()["id"]
    assert client.post(f"/api/scope-changes/{p_id}/{sc_id}/decision", headers=dev1_headers, json={"approval_status": "approved", "approved_by": "Dev"}).status_code == 403
    assert client.post(f"/api/scope-changes/{p_id}/{sc_id}/decision", headers=client_headers, json={"approval_status": "approved", "approved_by": "Client One"}).status_code == 200

    # Messages between Client and Developer
    assert (
        client.post(
            f"/api/messages/{p_id}",
            headers=client_headers,
            json={"message_text": "Excited to see the first milestone!"},
        ).status_code
        == 201
    )
    msgs = client.get(f"/api/messages/{p_id}", headers=dev1_headers).json()
    assert len(msgs) == 1

    # Developer submits final delivery -> Client requests corrections -> Developer resubmits -> Client accepts -> COMPLETED
    assert (
        client.put(
            f"/api/submissions/{p_id}",
            headers=dev1_headers,
            json={"live_website_url": "https://demo.vercel.app", "submission_notes": "Ready!"},
        ).status_code
        == 200
    )
    assert (
        client.post(
            f"/api/submissions/{p_id}/client-decision",
            headers=client_headers,
            json={"decision": "corrections_requested", "feedback": "Please update footer."},
        ).status_code
        == 200
    )
    assert (
        client.put(
            f"/api/submissions/{p_id}",
            headers=dev1_headers,
            json={"live_website_url": "https://demo.vercel.app", "submission_notes": "Footer updated!"},
        ).status_code
        == 200
    )
    fin = client.post(
        f"/api/submissions/{p_id}/client-decision",
        headers=client_headers,
        json={"decision": "accepted", "feedback": "Great work!"},
    )
    assert fin.status_code == 200
    assert client.get(f"/api/projects/{p_id}", headers=client_headers).json()["status"] == "COMPLETED"


def test_evidence_verification_readiness_and_priority_questions():
    rate_limiter._hits.clear()
    from app.services.ai_service import _enforce_evidence_rules, verify_quote_in_request
    from app.schemas.all_schemas import AIAnalysisStructuredOutput, AnalyzedRequirementItem

    orig = "I need a modern website for my bakery with cake photos, quickly."
    assert verify_quote_in_request("website for my bakery", orig) is True
    assert verify_quote_in_request("online payment checkout", orig) is False

    # Unsupported quote cannot remain 'confirmed'
    sample = AIAnalysisStructuredOutput(
        functional_requirements=[
            AnalyzedRequirementItem(
                title="Bakery Website",
                description="Website for bakery",
                classification="confirmed",
                original_quote="website for my bakery",
            ),
            AnalyzedRequirementItem(
                title="Fabricated Confirmed Item",
                description="AI guessed this",
                classification="confirmed",
                original_quote="nonexistent quote",
            ),
            AnalyzedRequirementItem(
                title="Modern Design",
                description="Modern UI",
                classification="confirmed",
                original_quote="modern",
            ),
        ]
    )
    checked = _enforce_evidence_rules(sample, orig)
    assert checked.functional_requirements[0].verification_status == "verified"
    assert checked.functional_requirements[0].classification == "confirmed"
    assert checked.functional_requirements[1].verification_status == "unsupported"
    assert checked.functional_requirements[1].classification == "unclear"
    assert checked.functional_requirements[2].classification == "unclear"

    # Empty project readiness
    c_headers = _register_and_login("ev_client@example.com", "Ev Client", role="client")
    d_headers = _register_and_login("ev_dev@example.com", "Ev Dev", role="developer")
    p_id = client.post(
        "/api/projects",
        headers=c_headers,
        json={"title": "Bakery Site", "description": orig, "is_open_for_developers": True},
    ).json()["id"]
    empty_r = client.get(f"/api/requirements/{p_id}/readiness", headers=c_headers).json()
    assert empty_r["readiness_percentage"] == 0
    assert empty_r["readiness_label"] == "Not analysed"

    assert client.post(f"/api/developer/available-projects/{p_id}/accept", headers=d_headers, json={}).status_code == 200
    assert (
        client.post(
            f"/api/analysis/{p_id}/submit",
            headers=d_headers,
            data={"raw_text": orig, "run_analysis": "true"},
        ).status_code
        == 201
    )

    r_before = client.get(f"/api/requirements/{p_id}/readiness", headers=d_headers).json()
    assert r_before["total_requirements"] >= 1
    assert r_before["critical_pending_questions"] >= 1

    # Answering a linked critical question updates requirement & records RequirementHistory
    qs = client.get(f"/api/questions/{p_id}", headers=c_headers).json()
    assert any(q["priority"] == "critical" for q in qs)
    linked_q = next((q for q in qs if q["requirement_id"]), qs[0])
    assert (
        client.post(
            f"/api/questions/{p_id}/{linked_q['id']}/responses",
            headers=c_headers,
            json={"responder_name": "Ev Client", "response_text": "Yes, online cake ordering is required."},
        ).status_code
        == 201
    )
    hist = client.get(f"/api/requirements/{p_id}/history", headers=d_headers).json()
    assert len(hist) >= 1

    # Voice transcription validation tests
    empty_voice = client.post(
        "/api/voice/transcribe",
        headers=d_headers,
        files={"audio": ("empty.webm", b"", "audio/webm")},
    )
    assert empty_voice.status_code == 400

    bad_mime = client.post(
        "/api/voice/transcribe",
        headers=d_headers,
        files={"audio": ("bad.txt", b"hello", "text/plain")},
    )
    assert bad_mime.status_code == 400

    # Browser speech fallback works cleanly when GEMINI_API_KEY is not set
    fb_voice = client.post(
        "/api/voice/transcribe",
        headers=d_headers,
        files={"audio": ("note.webm", b"webm-bytes", "audio/webm;codecs=opus")},
        data={"fallback_transcript": "I need a modern website for my bakery.", "language": "en"},
    )
    assert fb_voice.status_code == 200
    assert fb_voice.json()["success"] is True
    assert fb_voice.json()["transcription"] == "I need a modern website for my bakery."
