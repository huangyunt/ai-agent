import { expect, test } from "@playwright/test";

test("空输入时提示错误", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("消息内容").press("Enter");
  await expect(page.getByRole("alert")).toHaveText("请输入内容再发送");
});

const sseBody = (deltas: string[]) =>
  deltas
    .map((d) => `data: ${JSON.stringify({ delta: d })}\n\n`)
    .join("") + "data: [DONE]\n\n";

test("点击发送后显示流式回复", async ({ page }) => {
  await page.route(/\/api\/chat\/sse(\?|$)/, async (route) => {
    await new Promise((r) => setTimeout(r, 120));
    await route.fulfill({
      status: 200,
      contentType: "text/event-stream; charset=utf-8",
      body: sseBody(["mock: ", "收到消息 - 你好"]),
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
  await page.route(/\/api\/chat\/sse(\?|$)/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "text/event-stream; charset=utf-8",
      body: sseBody(["mock: 回车发送测试"]),
    });
  });

  await page.goto("/");
  await page.getByLabel("消息内容").fill("回车发送测试");
  await page.getByLabel("消息内容").press("Enter");
  await expect(page.locator(".chat-output-text")).toContainText(
    "回车发送测试"
  );
});

test("纯文本分块模式请求 /api/chat", async ({ page }) => {
  await page.route(/\/api\/chat(\?|$)/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "text/plain; charset=utf-8",
      body: "plain-mock-hello",
    });
  });

  await page.goto("/");
  await page.getByLabel("纯文本分块（/api/chat）").check();
  await page.getByLabel("消息内容").fill("任意");
  await page.getByRole("button", { name: "发送" }).click();
  await expect(page.locator(".chat-output-text")).toContainText(
    "plain-mock-hello"
  );
});

test("WebSocket 流式连接 /api/ws/chat", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("WebSocket（/api/ws/chat）").check();
  await page.getByLabel("消息内容").fill("ws-e2e");
  await page.getByRole("button", { name: "发送" }).click();
  await expect(page.locator(".chat-output-text")).toContainText("ws-e2e");
  await expect(page.getByRole("button", { name: "发送" })).toBeEnabled();
});
