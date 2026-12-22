const commonTerms = [
  "REST API", "Java", "Spring Boot", "JavaScript", "TypeScript", "React", "Node.js",
  "Python", "PostgreSQL", "MySQL", "Redis", "Docker", "Kubernetes", "Git", "CI/CD",
];

export function interviewTerms(interview, question, job) {
  const skills = (job?.skills ?? []).map((skill) => skill.skillName).filter(Boolean);
  const vocabulary = interview.interviewType === "BEHAVIORAL" ? skills : [...skills, ...commonTerms];
  const context = ` ${interview.targetRole} ${question?.aiQuestion ?? ""} `.toLowerCase()
    .replace(/[^\p{L}\p{N}.+#/]+/gu, " ");
  const relevant = vocabulary.filter((term) => context.includes(` ${term.toLowerCase()} `));
  const unique = new Map();
  for (const term of [...relevant, ...skills, ...vocabulary]) {
    const cleaned = term.trim();
    if (cleaned.length <= 40 && cleaned && !unique.has(cleaned.toLowerCase())) {
      unique.set(cleaned.toLowerCase(), cleaned);
    }
  }
  return [...unique.values()].slice(0, 16);
}
