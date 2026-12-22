import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import axios from "axios";
import Allcards from "./Allcards";

vi.mock("axios", () => ({ __esModule: true, default: { get: vi.fn(), isAxiosError: () => false } }));

const card = (n: number) => ({
  card_id: n,
  business_name: `Business ${n}`,
  business_desc: "desc",
  business_adress: "street",
  business_phone: "0501234567",
  business_image: "data:image/png;base64,AA==",
});

// A server with 13 cards and pages of 12
beforeEach(() => {
  vi.mocked(axios.get).mockImplementation(((_url: string, config: any) => {
    const { page, q } = config.params;
    const all = Array.from({ length: 13 }, (_, i) => card(i + 1)).filter(
      (c) => !q || c.business_name.includes(q)
    );
    return Promise.resolve({
      data: all.slice((page - 1) * 12, page * 12),
      headers: { "x-total-count": String(all.length) },
    });
  }) as any);
  window.matchMedia = () =>
    ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} } as any);
});
afterEach(cleanup);

const show = () =>
  render(
    <MemoryRouter>
      <Allcards />
    </MemoryRouter>
  );
const names = () => screen.queryAllByRole("heading", { level: 2 }).map((h) => h.textContent);

test("shows the first page with the full count, and Load more brings the rest", async () => {
  show();
  await screen.findByText("Business 12");
  expect(names()).toHaveLength(12);
  expect(screen.getByText("13 cards")).toBeInTheDocument();
  expect(screen.getByAltText("Business 1")).toHaveAttribute("loading", "lazy");
  fireEvent.click(screen.getByRole("button", { name: "Load more" }));
  await screen.findByText("Business 13");
  expect(names()).toHaveLength(13);
  expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
});

test("a search typed during the first load still shows the full count, and late answers are dropped", async () => {
  const answer = vi.mocked(axios.get).getMockImplementation()!;
  const waiting: (() => void)[] = [];
  vi.mocked(axios.get).mockImplementation(((url: string, config: any) =>
    new Promise((resolve) => waiting.push(() => resolve(answer(url, config))))) as any);
  show();
  fireEvent.change(screen.getByLabelText("Search cards"), { target: { value: "Business 13" } });
  await waitFor(() => expect(waiting).toHaveLength(2));
  waiting[1]();
  await screen.findByText("Business 13");
  expect(screen.queryByText("0 cards")).not.toBeInTheDocument();
  waiting[0]();
  await screen.findByText("13 cards");
  expect(names()).toEqual(["Business 13"]);
});

test("a failed search says so, and clearing it brings the cards back", async () => {
  show();
  await screen.findByText("Business 12");
  const search = screen.getByLabelText("Search cards");
  vi.mocked(axios.get).mockRejectedValueOnce(new Error("offline"));
  fireEvent.change(search, { target: { value: "Business 13" } });
  await screen.findByText("The search did not work. Change or clear it to try again.");
  fireEvent.change(search, { target: { value: "" } });
  await screen.findByText("Business 12");
});

test("search finds a card that is not on the first page, and clearing it goes back", async () => {
  show();
  await screen.findByText("Business 12");
  const search = screen.getByLabelText("Search cards");
  fireEvent.change(search, { target: { value: "Business 13" } });
  await screen.findByText("Business 13");
  expect(names()).toEqual(["Business 13"]);
  expect(screen.getByText("13 cards")).toBeInTheDocument();
  fireEvent.change(search, { target: { value: "nothing" } });
  await screen.findByText("No cards match your search.");
  fireEvent.change(search, { target: { value: "" } });
  await screen.findByText("Business 12");
  expect(names()).toHaveLength(12);
});
