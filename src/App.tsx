import { MotionConfig } from 'motion/react';
import { useState } from 'react';
import { GameTable } from './ui/GameTable';
import { RulesDialog } from './ui/RulesDialog';
import { useSettings } from './ui/settings';
import { SettingsDialog } from './ui/SettingsDialog';
import { SetupScreen } from './ui/SetupScreen';
import { useGame } from './ui/useGame';

export function App() {
  const [settings, updateSettings] = useSettings();
  const [dialog, setDialog] = useState<'rules' | 'settings' | null>(null);
  const { session, start, leave, move, inputReady } = useGame(settings.speed, dialog !== null);

  const startGame = () => {
    setDialog(null);
    start(settings);
  };
  const newGame = () => {
    setDialog(null);
    leave();
  };

  return (
    <MotionConfig reducedMotion="user">
      {session ? (
        <GameTable
          session={session}
          inputReady={inputReady}
          autoAdvance={settings.autoAdvance}
          onMove={move}
          onSettings={() => setDialog('settings')}
          onPlayAgain={startGame}
          onNewGame={newGame}
        />
      ) : (
        <SetupScreen
          settings={settings}
          onChange={updateSettings}
          onStart={startGame}
          onRules={() => setDialog('rules')}
        />
      )}
      {dialog === 'rules' && <RulesDialog key="rules" onClose={() => setDialog(null)} />}
      {dialog === 'settings' && (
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
