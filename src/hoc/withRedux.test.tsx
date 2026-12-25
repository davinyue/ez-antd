import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { legacy_createStore as createStore } from 'redux';
import { afterEach, describe, expect, it, vi } from 'vitest';
import withRedux, { type WithReduxProps } from './withRedux';

interface RootState {
  counter: { count: number };
  other: { text: string };
}

type TestAction =
  | { type: 'INC' }
  | { type: 'SET_OTHER'; payload: string };

function reducer(
  state: RootState = { counter: { count: 0 }, other: { text: 'init' } },
  action: TestAction
): RootState {
  switch (action.type) {
    case 'INC':
      return { ...state, counter: { count: state.counter.count + 1 } };
    case 'SET_OTHER':
      return { ...state, other: { text: action.payload } };
    default:
      return state;
  }
}

describe('withRedux', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses shallowEqual to avoid unstable selector warnings and unrelated rerenders', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const store = createStore(reducer);
    let renderCount = 0;

    interface ViewProps extends WithReduxProps {
      count: number;
      label: string;
    }

    const BaseView: React.FC<ViewProps> = ({ count, label }) => {
      renderCount += 1;
      return (
        <div>
          <span data-testid="label">{label}</span>
          <span data-testid="count">{count}</span>
        </div>
      );
    };

    const ConnectedView = withRedux((state: RootState) => ({
      count: state.counter.count,
    }))(BaseView);

    render(
      <Provider store={store}>
        <ConnectedView label="demo" />
      </Provider>
    );

    expect(screen.getByTestId('label')).toHaveTextContent('demo');
    expect(screen.getByTestId('count')).toHaveTextContent('0');
    expect(warnSpy).not.toHaveBeenCalled();

    const rendersAfterMount = renderCount;

    act(() => {
      store.dispatch({ type: 'SET_OTHER', payload: 'changed' });
    });
    expect(renderCount).toBe(rendersAfterMount);

    act(() => {
      store.dispatch({ type: 'INC' });
    });
    expect(screen.getByTestId('count')).toHaveTextContent('1');
    expect(renderCount).toBe(rendersAfterMount + 1);
  });

  it('handles omitted stateMapProps and null/undefined mapped values safely', () => {
    const store = createStore(reducer);
    let renderCount = 0;

    interface DispatchOnlyProps extends WithReduxProps {
      title: string;
    }

    const BaseView: React.FC<DispatchOnlyProps> = ({ title, dispatch }) => {
      renderCount += 1;
      return (
        <button type="button" onClick={() => dispatch({ type: 'INC' })}>
          {title}
        </button>
      );
    };

    const DefaultConnected = withRedux()(BaseView);
    const NullConnected = withRedux(() => null as unknown as object)(BaseView);

    render(
      <Provider store={store}>
        <DefaultConnected title="default" />
        <NullConnected title="null" />
      </Provider>
    );

    const rendersAfterMount = renderCount;
    act(() => {
      store.dispatch({ type: 'SET_OTHER', payload: 'next' });
    });
    expect(renderCount).toBe(rendersAfterMount);
  });
});
