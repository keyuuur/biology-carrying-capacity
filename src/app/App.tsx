import { useEffect, useReducer, useRef, useState } from 'react'
import type { HabitatAssetStatus } from '../game/habitatScene'
import {
  previewResultSaver,
  type ResultSaveReceipt,
} from '../learning/resultSchema'
import { CerPanel } from '../ui/CerPanel'
import { MissionIntro } from '../ui/MissionIntro'
import { ResultsPanel } from '../ui/ResultsPanel'
import { SandboxPanel } from '../ui/SandboxPanel'
import { SimulationPanel } from '../ui/SimulationPanel'
import { createMissionState, missionReducer } from './missionState'
import './game.css'

export function App() {
  const [state, dispatch] = useReducer(
    missionReducer,
    undefined,
    createMissionState,
  )
  const [assetStatus, setAssetStatus] =
    useState<HabitatAssetStatus>('loading')
  const [saveReceipt, setSaveReceipt] = useState<ResultSaveReceipt | null>(null)
  const [roundLocked, setRoundLocked] = useState(false)
  const mainContentRef = useRef<HTMLDivElement>(null)
  const roundLockRef = useRef(false)
  const roundTimerRef = useRef<number | null>(null)

  useEffect(() => {
    mainContentRef.current?.focus({ preventScroll: true })
  }, [state.phase])

  useEffect(
    () => () => {
      if (roundTimerRef.current !== null) {
        window.clearTimeout(roundTimerRef.current)
      }
    },
    [],
  )

  useEffect(() => {
    if (state.phase !== 'results' || saveReceipt) return

    let active = true
    previewResultSaver.save(state.session).then((receipt) => {
      if (active) setSaveReceipt(receipt)
    })

    return () => {
      active = false
    }
  }, [state.phase, state.session, saveReceipt])

  const restart = () => {
    if (roundTimerRef.current !== null) {
      window.clearTimeout(roundTimerRef.current)
    }
    roundLockRef.current = false
    setRoundLocked(false)
    setSaveReceipt(null)
    setAssetStatus('loading')
    dispatch({ type: 'restart' })
  }

  const runRound = () => {
    if (roundLockRef.current) return

    roundLockRef.current = true
    setRoundLocked(true)
    dispatch({ type: 'run-round' })
    roundTimerRef.current = window.setTimeout(() => {
      roundLockRef.current = false
      roundTimerRef.current = null
      setRoundLocked(false)
    }, 650)
  }

  return (
    <div className="app-frame">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <div className="app-brand" aria-label="Habitat Balance Lab">
        <span className="brand-mark" aria-hidden="true">HB</span>
        <div>
          <strong>Habitat Balance Lab</strong>
          <small>Carrying capacity investigation</small>
        </div>
      </div>

      <div id="main-content" ref={mainContentRef} tabIndex={-1}>
        {state.phase === 'briefing' && (
          <MissionIntro
            prediction={state.session.predictions.baseline}
            onPredictionChange={(prediction) =>
              dispatch({ type: 'set-baseline-prediction', prediction })
            }
            onStart={() => dispatch({ type: 'start-mission' })}
          />
        )}

        {state.phase === 'simulation' && (
          <SimulationPanel
            state={state}
            assetStatus={assetStatus}
            roundLocked={roundLocked}
            onAssetStatus={setAssetStatus}
            onSelectIntervention={(intervention) =>
              dispatch({ type: 'choose-intervention', intervention })
            }
            onInterventionPrediction={(prediction) =>
              dispatch({ type: 'set-intervention-prediction', prediction })
            }
            onRunRound={runRound}
          />
        )}

        {state.phase === 'cer' && (
          <CerPanel
            state={state}
            onSelectEvidence={(point) =>
              dispatch({ type: 'select-evidence', point })
            }
            onInterpretationChange={(value) =>
              dispatch({ type: 'set-interpretation', value })
            }
            onClaimChange={(value) => dispatch({ type: 'set-claim', value })}
            onReasoningChange={(value) =>
              dispatch({ type: 'set-reasoning', value })
            }
            onComplete={() => dispatch({ type: 'complete-mission' })}
          />
        )}

        {state.phase === 'results' && (
          <ResultsPanel
            session={state.session}
            receipt={saveReceipt}
            onRestart={restart}
            onOpenSandbox={() => dispatch({ type: 'open-sandbox' })}
          />
        )}

        {state.phase === 'sandbox' && (
          <SandboxPanel
            onReturn={() => dispatch({ type: 'return-to-results' })}
          />
        )}
      </div>

      <footer className="app-footer">
        <span>Anonymous classroom simulation</span>
        <span>No score • No login • No data sent</span>
      </footer>
    </div>
  )
}
