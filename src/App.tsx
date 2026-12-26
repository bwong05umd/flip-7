import { MotionConfig } from 'motion/react';
import { useState } from 'react';
import { analyze, type Analysis } from './analysis/analyze';
import { fromGameEvents } from './analysis/replay';
import { emptySnapshot, patchPlayer, type Snapshot } from './analysis/scenario';
import type { Experiment } from './experiment/monteCarlo';
import type { Session } from './session/session';
import { newScenario, useAnalyzer } from './ui/analyzer/useAnalyzer';
import { GameTable } from './ui/GameTable';
import { AnalyzerPage } from './ui/pages/AnalyzerPage';
import { ExperimentPage } from './ui/pages/ExperimentPage';
import { HomePage } from './ui/pages/HomePage';
import { LearnPage } from './ui/pages/LearnPage';
import { RulesDialog } from './ui/RulesDialog';
import { useSettings } from './ui/settings';
import { SettingsDialog } from './ui/SettingsDialog';
import { SetupScreen } from './ui/SetupScreen';
import { Page } from './ui/shell/Page';
import { go, useRoute } from './ui/shell/route';
import { useGame } from './ui/useGame';

const EXAMPLE: Snapshot = patchPlayer(emptySnapshot(3), 0, {
  faces: ['number:3', 'number:7', 'number:12'],
});

export function App() {
  const route = useRoute();
  const [settings, updateSettings] = useSettings();
  const [dialog, setDialog] = useState<'rules' | 'settings' | null>(null);
  const { session, start, leave, move, inputReady } = useGame(
    settings.speed,
    dialog !== null || route !== 'play',
  );
  const analyzer = useAnalyzer();
  const [experiment, setExperiment] = useState<Experiment & { id: number }>(() => ({
    id: 0,
    title: 'Example hand',
    trace: analyze(EXAMPLE, 'quick', 0)!.trace,
  }));

  const startGame = () => {
    setDialog(null);
    start(settings);
  };
  const newGame = () => {
    setDialog(null);
    leave();
  };
  const openExperiment = (title: string, { trace }: Analysis) => {
    setExperiment((e) => ({ id: e.id + 1, title, trace }));
    go('experiment');
  };
  const openAnalyzer = (snapshot: Snapshot) => {
    const discards = snapshot.previousRounds.length > 0;
    analyzer.open(newScenario({ snapshot, level: discards ? 'full' : 'quick' }));
    go('analyzer');
  };
  /** The simulated game becomes an ordinary replay, so the Analyzer works it out independently. */
  const analyzeGame = ({ game, events }: Session) => {
    const names = game.players.map((p, i) => ({ name: i === 0 ? 'You' : p.name }));
    analyzer.open(
      newScenario({
        title: `Simulated game, round ${game.round}`,
        level: 'full',
        snapshot: {
          ...emptySnapshot(0),
          players: names.map(({ name }) => ({ name, status: 'active', faces: [] })),
          record: 'complete',
        },
        events: fromGameEvents(events),
      }),
    );
    go('analyzer');
  };

  const page = () => {
    switch (route) {
      case 'home':
        return <HomePage onAnalyze={openAnalyzer} />;
      case 'learn':
        return (
          <LearnPage
            onAnalyze={openAnalyzer}
            onExperiment={(s) => openExperiment('Lesson hand', analyze(s, 'full', 0)!)}
          />
        );
      case 'analyzer':
        return <AnalyzerPage analyzer={analyzer} onExperiment={openExperiment} />;
      case 'experiment':
        return <ExperimentPage key={experiment.id} experiment={experiment} />;
      case 'play':
        return (
          <SetupScreen
            settings={settings}
            onChange={updateSettings}
            onStart={startGame}
            onRules={() => setDialog('rules')}
          />
        );
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      {route === 'play' && session ? (
        <GameTable
          session={session}
          inputReady={inputReady}
          autoAdvance={settings.autoAdvance}
          onMove={move}
          onSettings={() => setDialog('settings')}
          onPlayAgain={startGame}
          onNewGame={newGame}
          onAnalyze={() => analyzeGame(session)}
        />
      ) : (
        <Page route={route}>{page()}</Page>
      )}
      {route === 'play' && dialog === 'rules' && (
        <RulesDialog key="rules" onClose={() => setDialog(null)} />
      )}
      {route === 'play' && dialog === 'settings' && (
        <SettingsDialog
          key="settings"
          settings={settings}
          onChange={updateSettings}
          onClose={() => setDialog(null)}
          onRules={() => setDialog('rules')}
          onRestart={startGame}
          onNewGame={newGame}
        />
      )}
    </MotionConfig>
  );
}
