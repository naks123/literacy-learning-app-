import { render, screen, fireEvent } from "@testing-library/react-native";
import { BlendRoundGame } from "../src/components/games";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("@expo/vector-icons", () => require("./helpers/iconsMock"));
jest.mock("../src/lib/audio/audio", () => require("./helpers/audioMock").audioMock);

it("renders", async () => {
  const onResult = jest.fn();
  await render(<BlendRoundGame round={{ target: "sat", distractors: ["sap", "tam"] }} phonemes={["/s/", "/ă/", "/t/"]} seed="x" talk={() => undefined} onResult={onResult} onDone={() => undefined} />);
  await fireEvent.press(screen.getByTestId("option-sat"));
  expect(onResult).toHaveBeenCalledWith(true);
});
