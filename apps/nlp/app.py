from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
import re
from typing import List, Optional

app = FastAPI(
    title="Job Application Tracker NLP Service",
    description="Extracts technical skills, keywords, and qualifications from job descriptions and compares them with resumes transparently.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

TECH_SKILLS = [
    "Python", "TypeScript", "JavaScript", "Java", "Go", "Rust", "C++", "C#", "Ruby", "PHP",
    "React", "Next.js", "Vue", "Angular", "Svelte", "HTML", "CSS", "Tailwind CSS",
    "Node.js", "NestJS", "Express", "FastAPI", "Django", "Flask", "Spring Boot",
    "PostgreSQL", "MySQL", "MongoDB", "Redis", "SQLite", "Elasticsearch", "DynamoDB",
    "Docker", "Kubernetes", "Terraform", "AWS", "GCP", "Azure", "Linux", "Nginx",
    "GraphQL", "REST", "gRPC", "Kafka", "RabbitMQ", "BullMQ", "Prisma",
    "Git", "CI/CD", "GitHub Actions", "Jenkins", "Playwright", "Jest", "Pytest",
    "Machine Learning", "PyTorch", "TensorFlow", "Scikit-learn", "LLM", "RAG",
]

QUALIFICATION_PATTERNS = [
    r"(?:\d+\+?\s*years?\s+of\s+experience[^\.\n]*)",
    r"(?:bachelor'?s|master'?s|bs|ms|phd|degree\s+in\s+[^\.\n]+)",
    r"(?:experience\s+with\s+[^\.\n]+)",
    r"(?:strong\s+(?:knowledge|understanding|background)\s+(?:of|in)\s+[^\.\n]+)",
]

STOPWORDS = {
    "and", "the", "for", "with", "that", "this", "from", "your", "will", "have",
    "are", "our", "you", "work", "team", "role", "skills", "experience", "using",
    "ability", "strong", "build", "building", "design", "develop", "software",
    "engineering", "engineer", "application", "applications", "systems", "into",
    "about", "more", "than", "their", "they", "what", "when", "where", "which",
}


class AnalyzeRequest(BaseModel):
    job_description: str = Field(..., min_length=10)
    resume_text: Optional[str] = ""


class AnalyzeResponse(BaseModel):
    extracted_skills: List[str]
    keywords: List[str]
    qualifications: List[str]
    matching_keywords: List[str]
    missing_keywords: List[str]
    match_score: Optional[int]
    disclaimer: str


def extract_skills(text: str) -> List[str]:
    found = []
    lower = text.lower()
    for skill in TECH_SKILLS:
        escaped = re.escape(skill.lower())
        if re.search(rf"(?:^|[^a-z0-9]){escaped}(?:$|[^a-z0-9])", lower):
            found.append(skill)
    return found


def extract_keywords(text: str, limit: int = 15) -> List[str]:
    words = re.findall(r"[a-zA-Z][a-zA-Z0-9\+\#\.\-]{2,}", text.lower())
    freq = {}
    for w in words:
        w_clean = w.strip(".-")
        if len(w_clean) < 3 or w_clean in STOPWORDS:
            continue
        freq[w_clean] = freq.get(w_clean, 0) + 1
    ranked = sorted(freq.items(), key=lambda x: (-x[1], x[0]))
    return [k for k, _ in ranked[:limit]]


def extract_qualifications(text: str) -> List[str]:
    results = []
    for pattern in QUALIFICATION_PATTERNS:
        matches = re.findall(pattern, text, flags=re.IGNORECASE)
        for m in matches:
            cleaned = m.strip(" .,-")
            if cleaned and cleaned not in results:
                results.append(cleaned)
    return results[:8]


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/analyze", response_model=AnalyzeResponse)
def analyze_job_description(payload: AnalyzeRequest):
    jd_skills = extract_skills(payload.job_description)
    jd_keywords = extract_keywords(payload.job_description)
    qualifications = extract_qualifications(payload.job_description)

    target_terms = list(dict.fromkeys(jd_skills + jd_keywords))

    matching = []
    missing = []
    match_score = None

    if payload.resume_text and payload.resume_text.strip():
        resume_lower = payload.resume_text.lower()
        for term in target_terms:
            escaped = re.escape(term.lower())
            if re.search(rf"(?:^|[^a-z0-9]){escaped}(?:$|[^a-z0-9])", resume_lower):
                matching.append(term)
            else:
                missing.append(term)

        if target_terms:
            match_score = round((len(matching) / len(target_terms)) * 100)
        else:
            match_score = 0

    return AnalyzeResponse(
        extracted_skills=jd_skills,
        keywords=jd_keywords,
        qualifications=qualifications,
        matching_keywords=matching,
        missing_keywords=missing,
        match_score=match_score,
        disclaimer=(
            "This transparent keyword match score only measures overlap between extracted terms "
            "and your resume text. It is a tailoring aid and does not guarantee ATS or hiring outcomes."
        ),
    )
