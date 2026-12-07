import React from 'react';
import { useTheme, type Theme } from '../../app/context/ThemeContext.js';
import { Card } from '../../components/Card.js';
import { Badge } from '../../components/Badge.js';
import { SunIcon, MoonIcon, CheckIcon } from '../../components/Icons.js';

const THEME_OPTIONS: ReadonlyArray<{
  readonly value: Theme;
  readonly label: string;
  readonly description: string;
  readonly swatchBg: string;
  readonly swatchSurface: string;
  readonly swatchText: string;
}> = [
  {
    value: 'light',
    label: 'Warm Light',
    description: 'High-contrast daylight surfaces with warm paper backgrounds and subtle ink borders.',
    swatchBg: '#faf9f6',
    swatchSurface: '#fffefa',
    swatchText: '#302e29',
  },
  {
    value: 'dark',
    label: 'Warm Dark',
    description: 'Low-glare charcoal surfaces tuned for long coding and review sessions.',
    swatchBg: '#252420',
    swatchSurface: '#302e29',
    swatchText: '#eeeae1',
  },
];

export const AppearanceSettingsPanel: React.FC = () => {
  const { theme, setTheme } = useTheme();

  return (
    <div className="g-settings-stack" data-testid="settings-panel-appearance">
      <Card className="g-settings-card" data-testid="appearance-settings-card">
        <div className="g-settings-card__head">
          <div>
            <h2 id="appearance-settings-heading">Appearance</h2>
            <p>Choose a readable theme across Chat, Agent workspace, Skills, and Settings.</p>
          </div>
          <Badge status="real" data-testid="appearance-active-theme-badge">
            Active: {theme === 'dark' ? 'Dark' : 'Light'}
          </Badge>
        </div>

        <div className="g-appearance-grid" role="group" aria-label="Theme selection">
          {THEME_OPTIONS.map((option) => {
            const isSelected = theme === option.value;
            return (
              <button
                key={option.value}
                type="button"
                className={`g-appearance-option${isSelected ? ' is-selected' : ''}`}
                aria-pressed={isSelected}
                onClick={() => setTheme(option.value)}
                data-testid={`appearance-theme-${option.value}`}
              >
                <div
                  className="g-appearance-option__preview"
                  style={{
                    backgroundColor: option.swatchBg,
                    color: option.swatchText,
                    borderColor: isSelected ? 'var(--giga-primary)' : 'var(--giga-border)',
                  }}
                  aria-hidden="true"
                >
                  <span style={{ backgroundColor: option.swatchSurface, color: option.swatchText }}>
                    {option.value === 'dark' ? <MoonIcon size={15} /> : <SunIcon size={15} />}
                    Aa
                  </span>
                </div>
                <div className="g-appearance-option__body">
                  <div className="g-appearance-option__title">
                    <strong>{option.label}</strong>
                    {isSelected && <CheckIcon size={15} aria-hidden="true" />}
                  </div>
                  <span>{option.description}</span>
                </div>
              </button>
            );
          })}
        </div>

        <p className="g-settings-muted">
          Only the light/dark theme preference is stored locally in this browser. Provider API keys and session tokens are never stored in browser storage.
        </p>
      </Card>
    </div>
  );
};
