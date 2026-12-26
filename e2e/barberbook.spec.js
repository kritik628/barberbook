import { expect, test } from "@playwright/test";

const DEMO_PASSWORD = "demo12345";

async function logIn(page, phone, password = DEMO_PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
}

// Opens the demo shop with haircut + barber chosen, two days from now
async function chooseSlot(page, time, barber = "Ravi") {
  await page.goto("/shop/demo-shop");
  await page.getByRole("button", { name: /^Haircut ₹300/ }).click();
  await page.getByRole("button", { name: barber }).click();
  await page.locator(".days button").nth(2).click();
  await page.getByRole("button", { name: time, exact: true }).click();
}

test("a new customer picks a slot, signs up and the booking is saved", async ({ page }) => {
  await chooseSlot(page, "11:00 am");
  await page.getByRole("button", { name: "Log in to book" }).click();
  await page.getByRole("link", { name: "Create an account" }).click();
  await page.getByLabel("Your name").fill("Test Customer");
  await page.getByLabel("Mobile number").fill("8000000001");
  await page.getByLabel("Password").fill("password123");
  await page.getByRole("button", { name: "Create account" }).click();

  // Back on the shop page with the same slot still chosen
  await page.getByRole("button", { name: "Book now" }).click();
  await expect(page.getByRole("heading", { name: "My bookings" })).toBeVisible();
  await expect(page.locator(".item")).toContainText("Haircut with Ravi");
  await expect(page.locator(".item")).toContainText("Confirmed");
});

test("when one person books, the slot closes on the other person's screen", async ({ page, browser }) => {
  const other = await browser.newPage();
  await other.goto("http://localhost:4100/shop/demo-shop");
  await other.getByRole("button", { name: /^Haircut ₹300/ }).click();
  await other.getByRole("button", { name: "Ravi" }).click();
  await other.locator(".days button").nth(2).click();
  const slot = other.getByRole("button", { name: "2:00 pm", exact: true });
  await expect(slot).toBeEnabled();

  await logIn(page, "6000000003");
  await chooseSlot(page, "2:00 pm");
  await page.getByRole("button", { name: "Book now" }).click();
  await expect(page.getByRole("heading", { name: "My bookings" })).toBeVisible();

  await expect(slot).toBeDisabled(); // no refresh happened here
  await other.close();
});

test("a customer can cancel a booking", async ({ page }) => {
  await logIn(page, "6000000003");
  await chooseSlot(page, "4:00 pm", "Imran");
  await page.getByRole("button", { name: "Book now" }).click();
  page.on("dialog", (dialog) => dialog.accept());
  const item = page.locator(".item", { hasText: "Imran" });
  await item.getByRole("button", { name: "Cancel" }).click();
  await expect(item).toContainText("Cancelled");
});

test("a barber adds a walk-in and sees it in the list, but not the owner's tabs", async ({ page }) => {
  await logIn(page, "6000000002");
  await expect(page.getByRole("button", { name: "Services" })).toHaveCount(0);
  await page.getByRole("button", { name: "Walk-in" }).click();
  await page.getByLabel("Day").fill(new Date(Date.now() + 86400000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }));
  await page.getByRole("button", { name: "12:00 pm", exact: true }).click();
  await page.getByLabel("Customer name").fill("Walk In Uncle");
  await page.getByRole("button", { name: "Save for 12:00 pm" }).click();
  await expect(page.getByRole("status")).toContainText("Saved: Walk In Uncle");
  await page.getByRole("button", { name: "Bookings" }).click();
  await page.getByRole("button", { name: "Tomorrow" }).click();
  await expect(page.locator(".item")).toContainText("Walk In Uncle");
});

test("a new shop signs up, sets itself up, and goes live after the admin approves", async ({ page, browser }) => {
  await page.goto("/register-shop");
  await page.getByLabel("Shop name").fill("Royal Cuts");
  await page.getByLabel("Address").fill("12 Main Road");
  await page.getByLabel("City").fill("Delhi");
  await page.getByLabel("Your name").fill("Shop Owner");
  await page.getByLabel("Mobile number").fill("8000000002");
  await page.getByLabel("Password").fill("password123");
  await page.getByRole("button", { name: "Add my shop" }).click();
  await expect(page.getByText("waiting for approval")).toBeVisible();

  await page.getByRole("button", { name: "Services" }).click();
  await page.getByLabel("Service name").fill("Kids haircut");
  await page.getByLabel("Price in ₹").fill("200");
  await page.getByRole("button", { name: "Add service" }).click();
  await expect(page.locator(".item")).toContainText("Kids haircut");

  await page.getByRole("button", { name: "Shop", exact: true }).click();
  await page.getByLabel("Sunday opens at").fill("09:00");
  await page.getByRole("button", { name: "Save hours" }).click();
  await expect(page.getByRole("status")).toContainText("saved");

  const adminContext = await browser.newContext({ baseURL: "http://localhost:4100" });
  const admin = await adminContext.newPage();
  await logIn(admin, "9999999999", "admin-pass-123");
  await admin.locator(".item", { hasText: "Royal Cuts" }).getByRole("button", { name: "Approve" }).click();
  await expect(admin.locator(".item", { hasText: "Royal Cuts" })).toContainText("Active");

  await page.goto("/");
  await page.getByLabel("Search shop or area").fill("royal");
  await page.getByRole("link", { name: /Royal Cuts/ }).click();
  await expect(page.getByText("Kids haircut")).toBeVisible();
  await adminContext.close();
});

test("a customer cannot open the dashboard or admin page", async ({ page }) => {
  await logIn(page, "6000000003");
  for (const path of ["/dashboard", "/admin"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Skip the waiting bench." })).toBeVisible();
  }
});
