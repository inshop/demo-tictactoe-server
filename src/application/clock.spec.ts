import { Clock } from './clock';

describe('Clock.schedule', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('runs the task after the delay and not before', () => {
    let ran = false;
    new Clock().schedule(1000, () => {
      ran = true;
    });

    jest.advanceTimersByTime(999);
    expect(ran).toBe(false);

    jest.advanceTimersByTime(1);
    expect(ran).toBe(true);
  });

  it('does not run the task once cancelled', () => {
    let ran = false;
    const cancel = new Clock().schedule(1000, () => {
      ran = true;
    });

    cancel();
    jest.advanceTimersByTime(5000);

    expect(ran).toBe(false);
  });
});
