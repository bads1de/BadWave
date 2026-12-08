const mockCache = jest.fn((fn: unknown) => fn);

jest.mock("react", () => {
  const actual = jest.requireActual<typeof import("react")>("react");
  return Object.assign({}, actual, {
    cache: (fn: unknown) => mockCache(fn),
  });
});

const mockGetUser = jest.fn();
const mockCreateClient = jest.fn(async () => ({
  auth: {
    getUser: mockGetUser,
  },
}));

jest.mock("@/libs/supabase/server", () => ({
  createClient: () => mockCreateClient(),
}));

import { getServerUser } from "@/libs/supabase/getServerUser";

const cacheCallsOnImport = mockCache.mock.calls.length;

describe("libs/supabase/getServerUser", () => {
  it("React.cache でラップして定義されている", () => {
    expect(cacheCallsOnImport).toBe(1);
    expect(typeof getServerUser).toBe("function");
  });

  it("認証済みユーザーの場合は supabase.auth.getUser() の結果を返す", async () => {
    const expected = {
      data: { user: { id: "user-123", email: "test@example.com" } },
      error: null,
    };
    mockGetUser.mockResolvedValueOnce(expected);

    const result = await getServerUser();

    expect(mockCreateClient).toHaveBeenCalledTimes(1);
    expect(mockGetUser).toHaveBeenCalledTimes(1);
    expect(result).toEqual(expected);
  });

  it("未認証の場合は user: null を返す", async () => {
    const expected = {
      data: { user: null },
      error: null,
    };
    mockGetUser.mockResolvedValueOnce(expected);

    const result = await getServerUser();

    expect(result).toEqual(expected);
  });

  it("認証エラー時もエラーオブジェクトを含む戻り値をそのまま返す", async () => {
    const expected = {
      data: { user: null },
      error: { message: "Auth session missing" },
    };
    mockGetUser.mockResolvedValueOnce(expected);

    const result = await getServerUser();

    expect(result).toEqual(expected);
  });
});
