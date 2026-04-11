import { expect, test } from "@playwright/test";

test("空输入时提示错误", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("消息内容").press("Enter");
  await expect(page.getByRole("alert")).toHaveText("请输入内容再发送");
});

test("点击发送后显示流式回复", async ({ page }) => {
  await page.route("**/api/chat", async (route) => {
    await new Promise((r) => setTimeout(r, 120));
    await route.fulfill({
      status: 200,
      contentType: "text/plain; charset=utf-8",
      body: "mock: 收到消息 - 你好",
    });
  });

  await page.goto("/");
  await page.getByLabel("消息内容").fill("你好");
  await page.getByRole("button", { name: "发送" }).click();

  await expect(page.getByRole("button", { name: "生成中…" })).toBeDisabled();
  await expect(page.locator(".chat-output-text")).toContainText(
    "mock: 收到消息 - 你好"
  );
  await expect(page.getByRole("button", { name: "发送" })).toBeEnabled();
});

test("按回车可以发送消息", async ({ page }) => {
  await page.route("**/api/chat", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "text/plain; charset=utf-8",
      body: "mock: 回车发送测试",
    });
  });

  await page.goto("/");
  await page.getByLabel("消息内容").fill("回车发送测试");
  await page.getByLabel("消息内容").press("Enter");
  await expect(page.locator(".chat-output-text")).toContainText(
    "回车发送测试"
  );
});
