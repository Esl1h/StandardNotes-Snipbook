import ComponentRelay from './ComponentRelay';

const registered = {
  action: 'component-registered',
  sessionKey: 'k',
  componentData: {},
  data: { environment: 'web', platform: 'linux', uuid: 'u', activeThemeUrls: [] },
};

const send = (source: unknown) =>
  window.dispatchEvent(new MessageEvent('message', { data: registered, origin: 'null', source: source as Window }));

describe('ComponentRelay message source', () => {
  it('registers on a message from the parent window', () => {
    const onReady = vi.fn();
    const relay = new ComponentRelay({
      targetWindow: window,
      onReady,
      handleRequestForContentHeight: () => undefined,
    });
    send(window.parent);
    expect(onReady).toHaveBeenCalledTimes(1);
    relay.deinit();
  });

  it('ignores a message from any other window', () => {
    const onReady = vi.fn();
    const relay = new ComponentRelay({
      targetWindow: window,
      onReady,
      handleRequestForContentHeight: () => undefined,
    });
    send({} as Window);
    expect(onReady).not.toHaveBeenCalled();
    relay.deinit();
  });
});

describe('ComponentRelay.releaseSavedPayloads', () => {
  // The method runs on the private state, without a full registration.
  const run = (sentMessages: unknown) =>
    (ComponentRelay.prototype as unknown as { releaseSavedPayloads: () => void }).releaseSavedPayloads.call(
      { sentMessages }
    );

  it('empties the items of a save, keeping the id for the reply', () => {
    const message = {
      messageId: 'm1',
      data: { items: [{ content_type: 'Note', content: { text: 'the whole note' } }] },
    };
    run([message]);
    expect(message.data.items).toEqual([]);
    expect(message.messageId).toBe('m1');
  });

  it('leaves messages without an items payload alone', () => {
    const message = { messageId: 'm2', data: { uuid: 'n1' } };
    run([message]);
    expect(message.data).toEqual({ uuid: 'n1' });
  });
});

/** A registered relay, the messages it posted, and a way to answer them. */
const connect = () => {
  vi.useFakeTimers();
  const posted: any[] = [];
  vi.spyOn(window.parent, 'postMessage').mockImplementation((message: any) => void posted.push(message));
  const relay = new ComponentRelay({ targetWindow: window, handleRequestForContentHeight: () => undefined });
  const host = (data: object) =>
    window.dispatchEvent(new MessageEvent('message', { data, origin: 'null', source: window.parent }));
  let current: any;
  relay.streamContextItem((item) => (current = item));
  host(registered);
  const stream = posted.find((message) => message.action === 'stream-context-item');
  return {
    relay,
    saves: () => posted.filter((message) => message.action === 'save-items'),
    open: (uuid: string) => host({ action: 'reply', original: stream, data: { item: { uuid, content: {} } } }),
    reply: (original: any) => host({ action: 'reply', original, data: {} }),
    save: () => {
      relay.saveItemWithPresave(current, () => {});
      vi.advanceTimersByTime(250);
    },
    edit: () => relay.saveItemWithPresave(current, () => {}),
    close: () => {
      relay.deinit();
      vi.useRealTimers();
      vi.restoreAllMocks();
    },
  };
};

describe('ComponentRelay saving', () => {
  it('does not send a note again after switching away from it', () => {
    const host = connect();
    host.open('A');
    host.edit();
    host.open('B');
    host.save();
    expect(host.saves().map((message) => message.data.items.map((item: any) => item.uuid))).toEqual([
      ['A'],
      ['B'],
    ]);
    host.saves().forEach(host.reply);
    host.close();
  });
});

describe('ComponentRelay sent messages', () => {
  it('keeps only those still waiting for a reply', () => {
    const host = connect();
    host.open('A');
    for (let i = 0; i < 3; i++) {
      host.save();
      window.dispatchEvent(new MouseEvent('click'));
    }
    host.saves().forEach(host.reply);
    const kept = (host.relay as unknown as { sentMessages: Array<{ action: string }> }).sentMessages;
    expect(kept.map((message) => message.action)).toEqual(['stream-context-item']);
    host.close();
  });
});
