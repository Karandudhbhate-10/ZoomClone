import { render, screen } from "@testing-library/react";
import App from "./App";
import { extractMeetingCode } from "./utils/meetingCode";

jest.mock("axios", () => ({
  create: () => ({
    post: jest.fn(),
    get: jest.fn(),
  }),
}));

test("renders Baat Cheet landing page", () => {
  render(<App />);
  const headingElement = screen.getByText(/Baat Cheet/i);
  expect(headingElement).toBeInTheDocument();
});

test("extractMeetingCode parses both raw codes and full meeting links", () => {
  expect(extractMeetingCode("shh-bzch-ufk")).toBe("shh-bzch-ufk");
  expect(extractMeetingCode("/shh-bzch-ufk")).toBe("shh-bzch-ufk");
  expect(extractMeetingCode("http://localhost:3000/shh-bzch-ufk")).toBe(
    "shh-bzch-ufk"
  );
  expect(extractMeetingCode("https://example.com/shh-bzch-ufk/")).toBe(
    "shh-bzch-ufk"
  );
  expect(extractMeetingCode("   ")).toBe("");
});
