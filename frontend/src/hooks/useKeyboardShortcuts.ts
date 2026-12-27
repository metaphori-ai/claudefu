import { useEffect } from 'react';
import { SaveSettings } from '../../wailsjs/go/main/App';
import { settings as settingsModel } from '../../wailsjs/go/models';
import { workspace } from '../../wailsjs/go/models';
import { debugLogger } from '../utils/debugLogger';

interface KeyboardShortcutConfig {
  onHardReload: () => void;
  onNewWorkspace: () => void;
  onSelectAgent: (agentId: string) => void;
  onToggleTerminal: () => void;
  onOpenAgentFinder: () => void;
  agents: workspace.Agent[];
  settings: any;
  onSettingsChange: (s: any) => void;
}

export function useKeyboardShortcuts(config: KeyboardShortcutConfig) {
  const { onHardReload, onNewWorkspace, onSelectAgent, onToggleTerminal, onOpenAgentFinder,
          agents, settings, onSettingsChange } = config;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Note: CMD-S is handled by individual dialogs/panes when open
      // No global CMD-S handler here to avoid conflicts

      if ((e.metaKey || e.ctrlKey) && e.key === 'n') {
        e.preventDefault();
        onNewWorkspace();
        return;
      }

      // CMD-F: agent finder (reaches agents past the CMD-1..9 range)
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        onOpenAgentFinder();
        return;
      }

      // CMD-Option-R: hard reload workspaces from disk (splash screen)
      // Use e.code because Option+R produces ® on macOS, not 'r'
      if ((e.metaKey || e.ctrlKey) && e.altKey && e.code === 'KeyR') {
        e.preventDefault();
        onHardReload();
        return;
      }

      // CMD-R: refresh current session messages from disk
      if ((e.metaKey || e.ctrlKey) && e.key === 'r') {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('claudefu:refresh-session'));
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key >= '1' && e.key <= '9') {
        e.preventDefault();
        const index = parseInt(e.key) - 1;
        if (index < agents.length) {
          onSelectAgent(agents[index].id);
        }
      }

      // Ctrl+` to toggle terminal
      if ((e.ctrlKey || e.metaKey) && e.key === '`') {
        e.preventDefault();
        onToggleTerminal();
        return;
      }

      // Ctrl+Shift+D to toggle debug logging
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        const newEnabled = !debugLogger.isEnabled();
        debugLogger.setEnabled(newEnabled);
        // Save to settings
        const newSettings = settingsModel.Settings.createFrom({
          ...settings,
          debugLogging: newEnabled
        });
        SaveSettings(newSettings).then(() => {
          onSettingsChange(newSettings);
          console.log(`[ClaudeFu] Debug logging ${newEnabled ? 'ENABLED' : 'DISABLED'} (Ctrl+Shift+D to toggle)`);
        });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [agents, settings, onNewWorkspace, onHardReload, onSelectAgent, onToggleTerminal, onOpenAgentFinder, onSettingsChange]);
}
