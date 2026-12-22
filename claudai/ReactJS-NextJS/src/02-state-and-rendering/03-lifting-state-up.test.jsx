import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import Demo, {
  CanonicalCelsiusCalculator,
  NaiveCalculator,
  TemperatureCalculator,
  toCelsius,
  toFahrenheit,
  tryConvert,
} from './03-lifting-state-up.jsx';

describe('helpers', () => {
  it('converts both ways', () => {
    expect(toFahrenheit(100)).toBe(212);
    expect(toCelsius(32)).toBe(0);
  });
  it('tryConvert handles empty, invalid and rounding', () => {
    expect(tryConvert('', toFahrenheit)).toBe('');
    expect(tryConvert('abc', toFahrenheit)).toBe('');
    expect(tryConvert('0.1', toFahrenheit)).toBe('32.18');
    expect(tryConvert('100', toCelsius)).toBe('37.778');
  });
});

describe('Approach 1 (naive) — the bug', () => {
  it('typing in Celsius does not update Fahrenheit', async () => {
    const user = userEvent.setup();
    render(<NaiveCalculator />);
    await user.type(screen.getByLabelText('Celsius'), '100');
    expect(screen.getByLabelText('Fahrenheit')).toHaveValue('');
  });
});

describe('Approach 2 (lifted state)', () => {
  it('Celsius drives Fahrenheit and the verdict', async () => {
    const user = userEvent.setup();
    render(<TemperatureCalculator />);
    expect(screen.getByText('Enter a temperature.')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Celsius'), '100');
    expect(screen.getByLabelText('Fahrenheit')).toHaveValue('212');
    expect(screen.getByText('The water would boil.')).toBeInTheDocument();
  });

  it('Fahrenheit drives Celsius', async () => {
    const user = userEvent.setup();
    render(<TemperatureCalculator />);
    await user.type(screen.getByLabelText('Fahrenheit'), '32');
    expect(screen.getByLabelText('Celsius')).toHaveValue('0');
    expect(screen.getByText('The water would not boil.')).toBeInTheDocument();
  });

  it('keeps the raw text in the active input and clears the other on invalid input', async () => {
    const user = userEvent.setup();
    render(<TemperatureCalculator />);
    await user.type(screen.getByLabelText('Celsius'), '1.');
    expect(screen.getByLabelText('Celsius')).toHaveValue('1.');
    await user.clear(screen.getByLabelText('Celsius'));
    await user.type(screen.getByLabelText('Celsius'), 'abc');
    expect(screen.getByLabelText('Fahrenheit')).toHaveValue('');
  });
});

describe('Approach 3A (canonical number)', () => {
  it('moving the Fahrenheit slider updates Celsius', () => {
    render(<CanonicalCelsiusCalculator />);
    fireEvent.change(screen.getByLabelText('Fahrenheit slider'), { target: { value: '212' } });
    expect(screen.getByText('The water would boil.')).toBeInTheDocument();
  });
});

it('Demo renders all approaches', () => {
  render(<Demo />);
  expect(screen.getAllByLabelText('Celsius')).toHaveLength(2);
  expect(screen.getByLabelText('Celsius slider')).toBeInTheDocument();
});
