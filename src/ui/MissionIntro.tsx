import { normalizeClassCode } from "../simulation/seededEvents";
import type { MissionAction, MissionState } from "../app/missionState";
import type { Dispatch } from "react";

const predictions = [
  { id: "increase", title: "Increase", detail: "The herd will grow." },
  { id: "decrease", title: "Decrease", detail: "The herd will shrink." },
  {
    id: "remain-stable",
    title: "Stay near 30",
    detail: "Births and deaths will remain balanced.",
  },
] as const;

export function MissionIntro({
  state,
  dispatch,
  notice,
}: {
  state: MissionState;
  dispatch: Dispatch<MissionAction>;
  notice?: string | null;
}) {
  const normalized = normalizeClassCode(state.classCodeInput);
  const codeTouched = state.classCodeInput.length > 0;
  return (
    <div className="mission-intro">
      <section className="intro-copy">
        <div className="mission-kicker">
          <span>Mission 02</span>
          <span>15–20 minutes</span>
        </div>
        <p className="eyebrow">Habitat stewardship simulator</p>
        <h1 tabIndex={-1}>
          Can your deer habitat recover from six uncertain seasons?
        </h1>
        <p className="intro-lede">
          Learn the model with two controlled rounds. Then protect one resource,
          make a prediction, and reveal the same seasonal events as your class.
        </p>
        <div className="mission-steps" aria-label="Mission sequence">
          <span>1. Establish the baseline</span>
          <span>2. Choose one stewardship action</span>
          <span>3. Predict before the event</span>
          <span>4. Use N, K, and demographics as evidence</span>
        </div>
        <div className="privacy-callout">
          <strong>Anonymous and on-device</strong>
          <span>No name, login, score, analytics, or transmitted data.</span>
        </div>
      </section>

      <section className="intro-panel panel" aria-labelledby="starting-title">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Starting conditions</p>
            <h2 id="starting-title">A stable herd of 30 deer</h2>
          </div>
          <span className="population-chip">30 deer</span>
        </div>
        {notice ? (
          <p className="inline-notice" role="status">
            {notice}
          </p>
        ) : null}
        <label className="field-label" htmlFor="class-code">
          Shared class code
          <small>
            Enter 4–6 letters or digits 2–9. This controls event order, not
            identity.
          </small>
        </label>
        <input
          id="class-code"
          className="class-code-input"
          value={state.classCodeInput}
          onChange={(event) =>
            dispatch({ type: "set-class-code", value: event.target.value })
          }
          autoComplete="off"
          spellCheck={false}
          inputMode="text"
          placeholder="DEER2"
          aria-invalid={codeTouched && !normalized}
        />
        {codeTouched && !normalized ? (
          <p className="field-error">
            Use 4–6 letters or digits 2–9. Spaces and hyphens are ignored.
          </p>
        ) : normalized ? (
          <p className="field-success">
            Your shared code will be {normalized}.
          </p>
        ) : null}

        <fieldset className="prediction-fieldset">
          <legend>Before you test: what will the stable population do?</legend>
          <p>Food supports 30 deer; water and space support 40.</p>
          <div className="prediction-options">
            {predictions.map((prediction) => (
              <label className="prediction-option" key={prediction.id}>
                <input
                  type="radio"
                  name="baseline-prediction"
                  value={prediction.id}
                  checked={state.baselinePrediction === prediction.id}
                  onChange={() =>
                    dispatch({
                      type: "set-baseline-prediction",
                      value: prediction.id,
                    })
                  }
                />
                <span>
                  <strong>{prediction.title}</strong>
                  <small>{prediction.detail}</small>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <button
          className="primary-button"
          disabled={!normalized || !state.baselinePrediction}
          onClick={() => dispatch({ type: "start-mission" })}
        >
          Enter the habitat <span aria-hidden="true">→</span>
        </button>
        <p className="model-disclosure">
          A round is an abstract habitat period—not automatically one year.
        </p>
      </section>
    </div>
  );
}
