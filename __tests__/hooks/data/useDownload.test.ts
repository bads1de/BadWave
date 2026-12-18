import { renderHook } from "@testing-library/react";
import useDownload from "@/hooks/data/useDownload";

describe("hooks/data/useDownload", () => {
  it("空文字の場合は fileUrl が undefined になること", () => {
    const { result } = renderHook(() => useDownload(""));

    expect(result.current.fileUrl).toBeUndefined();
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it("相対パスの場合は fileUrl が undefined になること", () => {
    const { result } = renderHook(() => useDownload("relative/path.mp3"));

    expect(result.current.fileUrl).toBeUndefined();
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it("https URL の場合は同期的にそのまま返すこと", () => {
    const { result } = renderHook(() =>
      useDownload("https://example.com/file.mp3")
    );

    expect(result.current.fileUrl).toBe("https://example.com/file.mp3");
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it("http URL の場合は同期的にそのまま返すこと", () => {
    const { result } = renderHook(() =>
      useDownload("http://example.com/file.mp3")
    );

    expect(result.current.fileUrl).toBe("http://example.com/file.mp3");
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
  });
});
