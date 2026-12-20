export type Role = {
  id: number;
  title: string;
  company: string;
  kind: string;
  category: string;
  location: string;
  workMode: string;
  monthlyPay: number | null;
  payNote: string;
  period: string;
  opensOn: string | null;
  deadline: string | null;
  skills: string;
  description: string;
  eligibility: string;
  link: string;
  source: string;
  checkedOn: string | null;
  archived: boolean;
};
export type Member = {
  id: number;
  email: string;
  name: string;
  role: string;
  city: string;
  headline: string;
  education: string;
  skills: string;
  experience: string;
  hasResume: boolean;
};
export type Stage = "SUBMITTED" | "SHORTLISTED" | "ACCEPTED" | "REJECTED" | "WITHDRAWN";
export type Tracked = {
  application: Pick<Role, "title" | "company" | "kind" | "link" | "source" | "archived"> & {
    id: number;
    userId: number;
    opportunityId: number;
    name: string;
    email: string;
    note: string;
    stage: Stage;
    hasResume: boolean;
    createdAt: string;
  };
  history: { applicationId: number; stage: Stage; changedAt: string }[];
};
export type Notice = {
  id: number;
  message: string;
  target: string;
  seen: boolean;
  createdAt: string;
};
export const stages: Record<Stage, string> = {
  SUBMITTED: "Submitted",
  SHORTLISTED: "Shortlisted",
  ACCEPTED: "Accepted",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
};
export const fields = [
  "Software Development",
  "Data & AI",
  "Design",
  "Marketing",
  "Engineering",
  "Finance",
  "Human Resources",
  "Product & Operations",
  "Research",
  "Cybersecurity",
  "Sales",
  "Content & Media",
  "Healthcare",
  "Education",
  "Law",
  "Other",
];
export function today() {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
export const dateText = (date: string) =>
  new Date(date.slice(0, 10) + "T12:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export const phase = (role: Role) =>
  role.deadline && role.deadline < today()
    ? "closed"
    : role.opensOn && role.opensOn > today()
      ? "upcoming"
      : "active";
export const pay = (role: Role) =>
  role.monthlyPay === null
    ? role.payNote
    : role.monthlyPay === 0
      ? "Unpaid"
      : "₹" + role.monthlyPay.toLocaleString("en-IN") + "/month";
export const tags = (raw: string) =>
  raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
export function progress(user: Member) {
  return Math.round(
    (100 *
      [
        user.name,
        user.city,
        user.headline,
        user.education,
        user.skills,
        user.experience,
        user.hasResume,
      ].filter(Boolean).length) /
      7,
  );
}
export function describe(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Try again.";
}

export async function api<T = void>(path: string, method = "GET", data?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  if (method !== "GET") {
    const csrf = await fetch("/api/auth/csrf", { cache: "no-store" });
    if (!csrf.ok) throw new Error("Unable to start a secure request. Refresh the page.");
    const { header, token } = await csrf.json();
    headers[header] = token;
  }
  const form = data instanceof FormData;
  if (data && !form) headers["Content-Type"] = "application/json";
  const response = await fetch("/api" + path, {
    method,
    headers,
    body: form ? data : JSON.stringify(data),
  });
  const raw = await response.text();
  let value;
  if (raw && response.headers.get("content-type")?.includes("json")) value = JSON.parse(raw);
  if (!response.ok) {
    if (response.status === 401 && path === "/session") return null as T;
    if (response.status === 401 && !path.startsWith("/auth/"))
      window.dispatchEvent(new Event("auth-expired"));
    const message =
      response.status === 401
        ? "Sign in to continue."
        : response.status === 403
          ? "Access denied. Refresh and try again."
          : "Please try again.";
    throw new Error(value?.message || message);
  }
  return value as T;
}
