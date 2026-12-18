import useAudioTimeStore from "@/hooks/stores/useAudioTimeStore";

describe("hooks/stores/useAudioTimeStore", () => {
  beforeEach(() => {
    useAudioTimeStore.getState().reset();
  });

  it("初期状態では currentTime が 0 であること", () => {
    expect(useAudioTimeStore.getState().currentTime).toBe(0);
  });

  it("setCurrentTime で再生時刻を更新できること", () => {
    useAudioTimeStore.getState().setCurrentTime(42.5);
    expect(useAudioTimeStore.getState().currentTime).toBe(42.5);
  });

  it("同じ値を設定したときは不要なリスナー通知を行わないこと", () => {
    useAudioTimeStore.getState().setCurrentTime(10);
    const listener = jest.fn();
    const unsubscribe = useAudioTimeStore.subscribe(listener);

    useAudioTimeStore.getState().setCurrentTime(10);
    expect(listener).not.toHaveBeenCalled();

    useAudioTimeStore.getState().setCurrentTime(11);
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
  });

  it("reset で currentTime が 0 に戻ること", () => {
    useAudioTimeStore.getState().setCurrentTime(123);
    useAudioTimeStore.getState().reset();
    expect(useAudioTimeStore.getState().currentTime).toBe(0);
  });
});
