import { ZOOMS, type Settings } from '../core/settings';

interface SettingsDialogProps {
  settings: Settings;
  onSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  onClose: () => void;
}

export default function SettingsDialog({ settings, onSetting, onClose }: SettingsDialogProps) {
  const toggle = (key: 'whitespace' | 'minimap' | 'autocomplete', label: string) => (
    <label>
      <span>{label}</span>
      <input
        type="checkbox"
        checked={settings[key]}
        onChange={(event) => onSetting(key, event.target.checked)}
      />
    </label>
  );
  return (
    <div
      className="backdrop"
      onPointerDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div
        className="dialog settings"
        role="dialog"
        aria-label="Settings"
        onKeyDown={(event) => event.key === 'Escape' && onClose()}
      >
        <label>
          <span>Keys</span>
          <select
            autoFocus
            value={settings.keys}
            onChange={(event) => onSetting('keys', event.target.value as Settings['keys'])}
          >
            <option value="default">Default</option>
            <option value="vim">Vim</option>
            <option value="emacs">Emacs</option>
          </select>
        </label>
        <label>
          <span>Indentation</span>
          <select
            value={settings.indent}
            onChange={(event) => onSetting('indent', event.target.value as Settings['indent'])}
          >
            <option value="2">2 spaces</option>
            <option value="4">4 spaces</option>
            <option value="tab">Tab</option>
          </select>
        </label>
        <label>
          <span>Font size</span>
          <select
            value={settings.zoom}
            onChange={(event) => onSetting('zoom', Number(event.target.value))}
          >
            {ZOOMS.map((zoom) => (
              <option key={zoom} value={zoom}>
                {zoom}%
              </option>
            ))}
          </select>
        </label>
        {toggle('autocomplete', 'Autocomplete (Tab accepts)')}
        {toggle('whitespace', 'Show white space')}
        {toggle('minimap', 'Minimap')}
        <div className="actions">
          <button type="button" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
