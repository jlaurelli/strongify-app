import { fireEvent, screen } from "expo-router/testing-library";
import { Alert } from "react-native";

import type { Database } from "@/db/database";
import { getRoutine, listRoutines } from "@/db/routines";
import {
  addExerciseToWorkout,
  addSet,
  completeSet,
  finishWorkout,
  getWorkout,
  removeSet,
  removeWorkoutExercise,
  startWorkout,
  updateSet,
} from "@/db/workouts";
import { createSeededTestDatabase } from "@/db/testing/test-database";
import { renderApp } from "@/testing/render-app";

/** Starts Push and logs every Set at `weight` kg × `reps`; returns the Workout's id. */
function logPush(
  db: Database,
  weight: number,
  reps: number,
  startedAt = new Date(),
): string {
  const id = startWorkout(db, { routineId: "push", now: startedAt });
  for (const { sets } of getWorkout(db, id).exercises) {
    for (const set of sets) {
      updateSet(db, set.id, { load: weight, reps });
      completeSet(db, set.id, startedAt);
    }
  }
  return id;
}

/** A finished Push Workout a week ago, every Set at `weight` kg × `reps`. */
function pushLastWeek(db: Database, weight: number, reps: number) {
  const startedAt = new Date(Date.now() - 7 * 24 * 3600 * 1000);
  finishWorkout(
    db,
    logPush(db, weight, reps, startedAt),
    new Date(startedAt.getTime() + 3600 * 1000),
  );
}

beforeEach(() => {
  jest.spyOn(Alert, "alert");
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("Finishing a Workout", () => {
  it("shows a 🏆 summary of the new Personal Records for each Exercise", async () => {
    const db = createSeededTestDatabase();
    pushLastWeek(db, 100, 5);
    const id = logPush(db, 100, 5);
    const bench = getWorkout(db, id).exercises[0];
    updateSet(db, bench.sets[0].id, { load: 105 });
    await renderApp(db, "/active-workout");

    await fireEvent.press(screen.getByRole("button", { name: "Finish" }));

    expect(screen.getByText(/🏆/)).toBeOnTheScreen();
    expect(
      screen.getByRole("header", { name: "Bench Press (Barbell)" }),
    ).toBeOnTheScreen();
    expect(screen.getByText("Heaviest weight: 105 kg × 5")).toBeOnTheScreen();
    expect(screen.getByText("Best Estimated 1RM: 122.5 kg")).toBeOnTheScreen();
    expect(
      screen.queryByRole("header", { name: "Overhead Press (Barbell)" }),
    ).toBeNull();
  });

  it("shows no Personal Records when there are none, and Done returns to the tab", async () => {
    const db = createSeededTestDatabase();
    pushLastWeek(db, 100, 5);
    logPush(db, 100, 5);
    await renderApp(db, "/workout");
    await fireEvent.press(
      screen.getByRole("button", { name: /^Active Workout: Push/ }),
    );

    await fireEvent.press(screen.getByRole("button", { name: "Finish" }));

    expect(
      screen.getByRole("header", { name: "Push finished" }),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/🏆/)).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Done" }));
    expect(screen).toHavePathname("/workout");
  });
});

/** Push routine's structure as [Exercise name, Target Set count]. */
function pushStructure(db: Database) {
  return getRoutine(db, "push").exercises.map((e) => [
    e.exercise.name,
    e.targetSets.length,
  ]);
}

describe("Updating the Routine", () => {
  /** An Active Push Workout without its last Exercise and with one Bench Press Set fewer. */
  function changedPush(db: Database) {
    const id = logPush(db, 100, 5);
    const { exercises } = getWorkout(db, id);
    removeWorkoutExercise(db, exercises.at(-1)!.id);
    removeSet(db, exercises[0].sets[2].id);
    return id;
  }

  it("asks after a structural change, and accepting updates the Routine", async () => {
    const db = createSeededTestDatabase();
    changedPush(db);
    await renderApp(db, "/active-workout");

    await fireEvent.press(screen.getByRole("button", { name: "Finish" }));
    expect(
      screen.getByText("Update Push with these changes?"),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Update Push" }));

    expect(pushStructure(db)).toEqual([
      ["Bench Press (Barbell)", 2],
      ["Overhead Press (Barbell)", 3],
      ["Incline Bench Press (Dumbbell)", 3],
      ["Lateral Raise (Dumbbell)", 3],
    ]);
    expect(screen.queryByText("Update Push with these changes?")).toBeNull();
  });

  it("leaves the Routine unchanged when declined", async () => {
    const db = createSeededTestDatabase();
    const before = pushStructure(db);
    changedPush(db);
    await renderApp(db, "/active-workout");

    await fireEvent.press(screen.getByRole("button", { name: "Finish" }));
    await fireEvent.press(screen.getByRole("button", { name: "Keep Push" }));

    expect(screen.queryByText("Update Push with these changes?")).toBeNull();
    expect(pushStructure(db)).toEqual(before);
  });

  it("does not ask when only weights or reps changed", async () => {
    const db = createSeededTestDatabase();
    pushLastWeek(db, 100, 5);
    logPush(db, 110, 3);
    await renderApp(db, "/active-workout");

    await fireEvent.press(screen.getByRole("button", { name: "Finish" }));

    expect(
      screen.getByRole("header", { name: "Push finished" }),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/with these changes\?/)).toBeNull();
  });
});

describe("Saving as a new Routine", () => {
  it("creates a Routine with the name given, from what was logged", async () => {
    const db = createSeededTestDatabase();
    const id = startWorkout(db, { now: new Date(2026, 10, 9, 18, 30) });
    // An empty Workout with one Exercise added and two Sets logged.
    const entry = addExerciseToWorkout(db, id, "pull-up");
    for (const reps of [8, 6]) {
      const setId = addSet(db, entry);
      updateSet(db, setId, { reps });
      completeSet(db, setId, new Date());
    }
    await renderApp(db, "/active-workout");
    await fireEvent.press(screen.getByRole("button", { name: "Finish" }));

    await fireEvent.press(
      screen.getByRole("button", { name: "Save as new Routine" }),
    );
    expect(screen.getByLabelText("Routine name")).toHaveProp(
      "value",
      "Evening Workout",
    );
    await fireEvent.changeText(
      screen.getByLabelText("Routine name"),
      "Pull-up ladder",
    );
    await fireEvent.press(screen.getByRole("button", { name: "Save Routine" }));

    const routine = listRoutines(db).find((r) => r.name === "Pull-up ladder");
    expect(routine).toBeDefined();
    expect(
      getRoutine(db, routine!.id).exercises.map((e) => [
        e.exercise.name,
        e.targetSets.map((t) => t.reps),
      ]),
    ).toEqual([["Pull-up", [8, 6]]]);
    expect(
      screen.getByText("Saved as the Routine Pull-up ladder."),
    ).toBeOnTheScreen();
  });

  it("cannot save without a name", async () => {
    const db = createSeededTestDatabase();
    logPush(db, 100, 5);
    await renderApp(db, "/active-workout");
    await fireEvent.press(screen.getByRole("button", { name: "Finish" }));
    await fireEvent.press(
      screen.getByRole("button", { name: "Save as new Routine" }),
    );

    await fireEvent.changeText(screen.getByLabelText("Routine name"), "  ");

    expect(screen.getByRole("button", { name: "Save Routine" })).toBeDisabled();
  });
});
