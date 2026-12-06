import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect } from "vitest";
import { Button } from "../button";
import { Badge } from "../badge";
import { Pane } from "../pane";
import { Section } from "../section";
import { Meter } from "../meter";
import { KeyValue } from "../key-value";
import { Tabs, TabsList, TabsPanel, TabsTab } from "../tabs";
import { Dialog, DialogContent, DialogDescription, DialogTrigger } from "../dialog";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "../menu";
import { buttonVariants } from "../button-variants";

describe("Button", () => {
  it("renders a native button with variant classes", () => {
    render(<Button variant="primary">deploy</Button>);
    const button = screen.getByRole("button", { name: "deploy" });
    expect(button.tagName).toBe("BUTTON");
    expect(button.className).toContain("bg-accent");
  });

  it("does not fire clicks when disabled", async () => {
    let clicks = 0;
    render(
      <Button disabled onClick={() => clicks++}>
        nope
      </Button>,
    );
    await userEvent.click(screen.getByRole("button", { name: "nope" }));
    expect(clicks).toBe(0);
  });

  it("lets className override variant classes", () => {
    render(<Button className="h-20">tall</Button>);
    const cls = screen.getByRole("button").className;
    expect(cls).toContain("h-20");
    expect(cls).not.toContain("h-9");
  });
});

describe("Badge", () => {
  it("applies tone and variant", () => {
    render(
      <Badge tone="magenta" variant="outline">
        research
      </Badge>,
    );
    const badge = screen.getByText("research");
    expect(badge.className).toContain("text-ansi-magenta");
    expect(badge.className).toContain("border-ansi-magenta");
  });
});

describe("Pane", () => {
  it("is a region named by its title", () => {
    render(<Pane title="~/projects">body</Pane>);
    expect(screen.getByRole("region", { name: "~/projects" })).toHaveTextContent("body");
  });

  it("marks the focused pane with the accent border", () => {
    render(
      <Pane title="zsh" focused>
        x
      </Pane>,
    );
    const pane = screen.getByRole("region", { name: "zsh" });
    expect(pane).toHaveAttribute("data-focused");
    expect(pane.className).toContain("border-accent");
  });

  it("omits the title bar when there is no title or meta", () => {
    const { container } = render(<Pane>bare</Pane>);
    expect(container.querySelector("header")).toBeNull();
  });
});

describe("Section", () => {
  it("labels the section with its title", () => {
    render(
      <Section title="publications" meta="3 total">
        <p>body</p>
      </Section>,
    );
    expect(screen.getByRole("region", { name: "publications" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "publications" })).toBeInTheDocument();
  });
});

describe("Meter", () => {
  it("exposes its value and draws a proportional text bar", () => {
    const { container } = render(<Meter label="C / C++" value={75} cells={8} />);
    const meter = screen.getByRole("meter", { name: "C / C++" });
    expect(meter).toHaveAttribute("aria-valuenow", "75");
    expect(container.textContent).toContain("[||||||··]");
  });
});

describe("KeyValue", () => {
  it("renders terms and values", () => {
    render(<KeyValue items={[["school", "UCF"]]} />);
    expect(screen.getByText("school").tagName).toBe("DT");
    expect(screen.getByText("UCF").tagName).toBe("DD");
  });
});

describe("Tabs", () => {
  it("switches panels on click and marks the active tab", async () => {
    render(
      <Tabs defaultValue="a">
        <TabsList>
          <TabsTab value="a" index={1}>
            overview
          </TabsTab>
          <TabsTab value="b" index={2}>
            results
          </TabsTab>
        </TabsList>
        <TabsPanel value="a">panel a</TabsPanel>
        <TabsPanel value="b">panel b</TabsPanel>
      </Tabs>,
    );
    expect(screen.getByRole("tab", { name: /overview/ })).toHaveAttribute("aria-selected", "true");
    await userEvent.click(screen.getByRole("tab", { name: /results/ }));
    expect(screen.getByRole("tab", { name: /results/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("panel b")).toBeVisible();
  });
});

describe("Dialog", () => {
  it("opens from its trigger with the title as its name, and closes with [x]", async () => {
    render(
      <Dialog>
        <DialogTrigger>open</DialogTrigger>
        <DialogContent title="new message">
          <DialogDescription>hello</DialogDescription>
        </DialogContent>
      </Dialog>,
    );
    await userEvent.click(screen.getByRole("button", { name: "open" }));
    const dialog = await screen.findByRole("dialog", { name: "new message" });
    expect(dialog).toHaveTextContent("hello");
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});

describe("Menu", () => {
  it("opens and runs an item", async () => {
    let picked = "";
    render(
      <Menu>
        <MenuTrigger>sort</MenuTrigger>
        <MenuContent>
          <MenuItem onClick={() => (picked = "date")}>date</MenuItem>
        </MenuContent>
      </Menu>,
    );
    await userEvent.click(screen.getByRole("button", { name: "sort" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "date" }));
    expect(picked).toBe("date");
  });
});

describe("button motion", () => {
  it("steps up on hover and sinks on press, only when motion is allowed", () => {
    const classes = buttonVariants().split(" ");
    expect(classes).toContain("motion-safe:hover:-translate-y-px");
    expect(classes).toContain("motion-safe:active:translate-y-px");
    expect(classes).toContain("disabled:!translate-y-0");
    expect(buttonVariants({ bracketed: true })).not.toContain("hover:-translate-y-px");
  });
});
