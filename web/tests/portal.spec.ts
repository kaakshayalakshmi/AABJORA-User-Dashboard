import { test, expect, type Page } from "@playwright/test";

async function fits(page: Page) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
  ).toBeTruthy();
}
test("search, filters, listing details, themes and compact layouts", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Explore opportunities" })).toBeVisible();
  await page.getByLabel("Search roles").fill("React");
  await page.getByLabel("Location", { exact: true }).fill("Hyderabad");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByText("Results for React · Hyderabad")).toBeVisible();
  await expect(page.getByRole("link", { name: "MERN Stack Intern" })).toBeVisible();
  await page.getByLabel("Monthly pay").selectOption("30000");
  await expect(page.getByText("No matches found")).toBeVisible();
  await page.getByText("Clear all").click();
  await expect(page.getByLabel("Monthly pay")).toHaveValue("");
  await page.getByLabel("All fields").selectOption("Design");
  await page.getByRole("link", { name: "Product Design Intern" }).first().click();
  await expect(page.getByText("Visit application site")).toHaveAttribute("href", /greenhouse/);
  await page.getByRole("button", { name: "Choose theme" }).click();
  await page.getByRole("button", { name: "Dark", exact: true }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "Dark");
  await page.getByRole("button", { name: "Choose theme" }).click();
  await page.getByRole("button", { name: "Solarized" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "Solarized");
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 825 });
    await fits(page);
  }
  await page.setViewportSize({ width: 390, height: 835 });
  await page.getByLabel("Site navigation").click();
  await page.locator("header").getByRole("link", { name: "Internships" }).click();
  await expect(page.getByRole("heading", { name: "Internships", exact: true })).toBeVisible();
  await fits(page);
  await page.goto("/admin");
  await expect(page).toHaveURL(/login/);
});

test("student profile, resume, apply, review, timeline and withdrawal", async ({ browser }) => {
  test.skip(
    !process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD,
    "Set an isolated test admin account",
  );
  const student = await browser.newPage({ viewport: { width: 390, height: 860 } });
  const admin = await browser.newPage();
  const email = "student-" + Date.now() + "@example.test";
  const password = "Student-" + Date.now();
  const error: string[] = [];
  for (const page of [student, admin]) {
    page.on("pageerror", (e) => error.push(e.message));
    page.on("dialog", async (d) => {
      await d.accept();
    });
  }
  await student.goto("/register");
  await student.getByLabel("Full name").fill("Test Student");
  await student.getByLabel("Email address").fill(email);
  await student.getByLabel("Password", { exact: true }).fill(password);
  await student.getByRole("button", { name: "Create account" }).click();
  await expect(student.getByText("Welcome, Test")).toBeVisible();
  await fits(student);
  await student.getByText("Complete your profile").click();
  await student.getByLabel("City").fill("Chennai");
  await student.getByLabel("Headline").fill("Developer");
  await student.getByLabel("Education").fill("BE Computer Science");
  await student.getByLabel("Skills separated").fill("React, Java");
  await student.getByLabel("Experience and projects").fill("Portfolio");
  await student.getByRole("button", { name: "Save changes" }).click();
  await expect(student.getByText("Profile updated.")).toBeVisible();
  await student.getByLabel("Upload PDF resume").setInputFiles({
    name: "resume.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.7\n%%EOF"),
  });
  await expect(student.getByText("100% complete")).toBeVisible();
  const [download] = await Promise.all([
    student.waitForEvent("download"),
    student.getByText("Download").click(),
  ]);
  expect(download.suggestedFilename()).toEqual("resume.pdf");
  await fits(student);
  await student.goto("/?via=AABJORA");
  const role = "Java Full Stack Intern";
  await student.getByRole("link", { name: role, exact: true }).click();
  await expect(student.getByRole("heading", { name: role, exact: true, level: 1 })).toBeVisible();
  await student.locator("aside").getByRole("button", { name: "Save opportunity" }).click();
  await expect(student.getByRole("button", { name: "Remove from saved" })).toBeVisible();
  await student.reload();
  await expect(student.getByRole("button", { name: "Remove from saved" })).toBeVisible();
  await student.getByRole("button", { name: "Apply now" }).click();
  await student.getByLabel("Why are you interested?").fill("I created a REST project with React.");
  await student.getByRole("button", { name: "Submit application" }).click();
  await expect(student.locator("article .badge").first()).toHaveText("Submitted");
  await fits(student);
  await admin.goto("/login");
  await admin.getByLabel("Email address").fill(process.env.ADMIN_EMAIL!);
  await admin.getByLabel("Password", { exact: true }).fill(process.env.ADMIN_PASSWORD!);
  await admin.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(admin.getByText("Admin dashboard", { exact: true })).toBeVisible();
  await admin.getByRole("button", { name: "Applications", exact: true }).click();
  await admin.getByLabel("Admin search").fill(email);
  await admin.getByRole("button", { name: "Shortlist", exact: true }).click();
  await expect(admin.locator("article .badge")).toHaveText("Shortlisted");
  await admin.getByRole("button", { name: "Accept", exact: true }).click();
  await expect(admin.locator("article .badge")).toHaveText("Accepted");
  await student.reload();
  await expect(student.locator("article .badge")).toHaveText("Accepted");
  await expect(student.locator(".timeline li")).toHaveCount(3);
  await student.goto("/?via=AABJORA");
  await student.getByRole("link", { name: "Junior Product Designer" }).click();
  await student.getByRole("button", { name: "Apply now" }).click();
  await student.getByLabel("Why are you interested?").fill("I built a UI prototype.");
  await student.getByRole("button", { name: "Submit application" }).click();
  await student.getByRole("button", { name: "Withdraw", exact: true }).click();
  await student.getByRole("button", { name: "Confirm update" }).click();
  await expect(student.locator("article .badge").first()).toHaveText("Withdrawn");
  await student.getByRole("link", { name: "Notifications" }).first().click();
  await expect(student.getByText(/Java Full Stack Intern.*accepted/)).toBeVisible();
  await student.getByRole("button", { name: "Mark all read" }).click();
  await expect(student.locator(".unread")).toHaveCount(0);
  await student.getByLabel("Account menu").click();
  await student.getByRole("button", { name: "Log out" }).click();
  await expect(student.getByText("Get started")).toBeVisible();
  await admin.getByRole("button", { name: "Listings", exact: true }).click();
  await admin.getByRole("button", { name: "Add opportunity" }).click();
  const title = "Test listing " + Date.now();
  for (const [name, v] of Object.entries({
    title,
    company: "Example Studio",
    category: "Design",
    location: "Chennai",
    period: "Full time",
    description: "Local test position",
    eligibility: "For testers",
    deadline: "2030-08-31",
  })) {
    await admin.locator('dialog [name="' + name + '"]').fill(v);
  }
  await admin.getByRole("button", { name: "Publish listing" }).click();
  await admin.getByRole("button", { name: "Edit " + title }).click();
  await admin.getByLabel("Description").fill("Updated listing");
  await admin.getByRole("button", { name: "Save changes" }).click();
  await admin.getByRole("button", { name: "Delete " + title }).click();
  await admin.getByRole("button", { name: "Remove listing" }).click();
  await expect(admin.getByText(title, { exact: true })).toHaveCount(0);
  await admin.setViewportSize({ width: 390, height: 840 });
  await fits(admin);
  expect(error).toEqual([]);
  await student.close();
  await admin.close();
});
