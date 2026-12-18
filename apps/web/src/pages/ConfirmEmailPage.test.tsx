import { afterEach, expect, spyOn, test } from "bun:test";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { ThemeContext } from "@/context/theme-context-shared";
import { client } from "@/lib/client";
import { ConfirmEmailPage } from "@/pages/ConfirmEmailPage";

let cleanup: (() => void) | undefined;

afterEach(() => {
  cleanup?.();
  cleanup = undefined;
});

async function renderAt(url: string) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);

  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[url]}>
        <ThemeContext.Provider
          value={{
            resolvedTheme: "light",
            setTheme: () => {},
            theme: "light",
            toggleTheme: () => {},
          }}
        >
          <ConfirmEmailPage />
        </ThemeContext.Provider>
      </MemoryRouter>
    );
  });

  cleanup = () => {
    act(() => root.unmount());
    container.remove();
  };

  return container;
}

test("confirms only on click, then says the address changed", async () => {
  const complete = spyOn(client, "completeEmailChange").mockResolvedValue(
    undefined
  );

  try {
    const container = await renderAt("/confirm-email?token=tc_email_abc");

    expect(complete).not.toHaveBeenCalled();

    const button = [...container.querySelectorAll("button")].find((element) =>
      element.textContent?.includes("Confirm new email address")
    );

    await act(async () => {
      button?.click();
      await Promise.resolve();
    });

    expect(complete).toHaveBeenCalledWith({ token: "tc_email_abc" });
    // Done: the confirm button is gone, so the link cannot be sent twice.
    expect(container.querySelector("button")).toBeNull();
  } finally {
    complete.mockRestore();
  }
});

test("a link without a token offers no confirm button", async () => {
  const container = await renderAt("/confirm-email");

  expect(container.querySelector("button")).toBeNull();
});
