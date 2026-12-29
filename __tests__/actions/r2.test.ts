import {
  uploadFileToR2,
  deleteFileFromR2,
  uploadAvatarToR2,
  deleteAvatarFromR2,
} from "@/actions/r2";
import s3Client from "@/libs/storage/s3";
import { requireAdmin } from "@/libs/auth/admin";
import { getServerUser } from "@/libs/supabase/getServerUser";
import { PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";

// Mock dependencies
jest.mock("@/libs/storage/s3", () => ({
  send: jest.fn(),
}));

jest.mock("@/libs/auth/admin", () => ({
  requireAdmin: jest.fn(),
}));

jest.mock("@/libs/supabase/getServerUser", () => ({
  getServerUser: jest.fn(),
}));

jest.mock("@aws-sdk/client-s3", () => ({
  PutObjectCommand: jest.fn(),
  DeleteObjectCommand: jest.fn(),
}));

describe("actions/r2", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.R2_SONG_URL = "https://r2.example.com";
  });

  describe("uploadFileToR2", () => {
    it("uploads file successfully", async () => {
      const consoleSpy = jest.spyOn(console, "error").mockImplementation();
      (requireAdmin as jest.Mock).mockResolvedValue(true);
      (s3Client.send as jest.Mock).mockResolvedValue({});

      // Mock File with arrayBuffer
      const file = {
        name: "test.mp3",
        type: "audio/mpeg",
        size: 1024,
        arrayBuffer: jest.fn().mockResolvedValue(new ArrayBuffer(8)),
      } as unknown as File;

      const formData = new FormData();
      // Override get to return our file object directly
      formData.get = jest.fn((key: string) => {
        if (key === "file") return file;
        if (key === "bucketName") return "song";
        if (key === "fileNamePrefix") return "prefix";
        return null;
      });

      const result = await uploadFileToR2(formData);

      if (!result.success) {
         console.log("Test failed with error:", result.error);
      }

      expect(requireAdmin).toHaveBeenCalled();
      expect(s3Client.send).toHaveBeenCalled();
      expect(result.success).toBe(true);
      expect(result.url).toContain("https://r2.example.com");
      
      consoleSpy.mockRestore();
    });

    it("fails if file is missing", async () => {
      const formData = new FormData();
      formData.append("bucketName", "song");

      const result = await uploadFileToR2(formData);

      expect(result.success).toBe(false);
      expect(result.error).toBe("ファイルとバケット名は必須です");
    });

    it("fails if file too large", async () => {
      (requireAdmin as jest.Mock).mockResolvedValue(true);
      
      // Mock large file
      const largeFile = {
        name: "large.mp3",
        size: 60 * 1024 * 1024, // 60MB
        arrayBuffer: jest.fn(),
      } as unknown as File;
      
      const formData = new FormData();
      // Override get for large file test
      formData.get = jest.fn((key: string) => {
        if (key === "file") return largeFile;
        if (key === "bucketName") return "song";
        return null;
      });

      const result = await uploadFileToR2(formData);

      expect(result.success).toBe(false);
      expect(result.error).toBe("ファイルのサイズが50MBを超えています");
    });
    it("fails if bucket name is invalid before calling s3Client.send", async () => {
      (requireAdmin as jest.Mock).mockResolvedValue(true);

      const file = {
        name: "test.mp3",
        type: "audio/mpeg",
        size: 1024,
        arrayBuffer: jest.fn().mockResolvedValue(new ArrayBuffer(8)),
      } as unknown as File;

      const formData = new FormData();
      formData.get = jest.fn((key: string) => {
        if (key === "file") return file;
        if (key === "bucketName") return "invalid-bucket";
        return null;
      });

      const result = await uploadFileToR2(formData);

      expect(result.success).toBe(false);
      expect(result.error).toBe("不正なバケット名です");
      expect(s3Client.send).not.toHaveBeenCalled();
    });

    it("fails if bucket public URL env var is missing instead of returning relative URL", async () => {
      (requireAdmin as jest.Mock).mockResolvedValue(true);
      const originalUrl = process.env.R2_SONG_URL;
      delete process.env.R2_SONG_URL;

      const file = {
        name: "test.mp3",
        type: "audio/mpeg",
        size: 1024,
        arrayBuffer: jest.fn().mockResolvedValue(new ArrayBuffer(8)),
      } as unknown as File;
      const formData = new FormData();
      formData.get = jest.fn((key: string) => {
        if (key === "file") return file;
        if (key === "bucketName") return "song";
        return null;
      });

      const result = await uploadFileToR2(formData);
      process.env.R2_SONG_URL = originalUrl;

      expect(result.success).toBe(false);
      expect(result.error).toBe("R2の公開URLが設定されていません");
      expect(s3Client.send).not.toHaveBeenCalled();
    });

    it("rejects disallowed MIME type or extension for the target bucket", async () => {
      (requireAdmin as jest.Mock).mockResolvedValue(true);
      const originalImageUrl = process.env.R2_IMAGE_URL;
      process.env.R2_IMAGE_URL = "https://img.example.com";

      const htmlFile = {
        name: "evil.html",
        type: "text/html",
        size: 100,
        arrayBuffer: jest.fn().mockResolvedValue(new ArrayBuffer(8)),
      } as unknown as File;
      const svgFile = {
        name: "xss.svg",
        type: "image/svg+xml",
        size: 100,
        arrayBuffer: jest.fn().mockResolvedValue(new ArrayBuffer(8)),
      } as unknown as File;

      const songFormData = new FormData();
      songFormData.get = jest.fn((key: string) => {
        if (key === "file") return htmlFile;
        if (key === "bucketName") return "song";
        return null;
      });
      const imageFormData = new FormData();
      imageFormData.get = jest.fn((key: string) => {
        if (key === "file") return svgFile;
        if (key === "bucketName") return "image";
        return null;
      });

      const songResult = await uploadFileToR2(songFormData);
      const imageResult = await uploadFileToR2(imageFormData);
      process.env.R2_IMAGE_URL = originalImageUrl;

      expect(songResult.success).toBe(false);
      expect(songResult.error).toBe("サポートされていないファイル形式です");
      expect(imageResult.success).toBe(false);
      expect(imageResult.error).toBe("サポートされていないファイル形式です");
      expect(s3Client.send).not.toHaveBeenCalled();
    });

    it("does not send ACL public-read header to R2", async () => {
      (requireAdmin as jest.Mock).mockResolvedValue(true);
      (s3Client.send as jest.Mock).mockResolvedValue({});

      const file = {
        name: "test.mp3",
        type: "audio/mpeg",
        size: 1024,
        arrayBuffer: jest.fn().mockResolvedValue(new ArrayBuffer(8)),
      } as unknown as File;
      const formData = new FormData();
      formData.get = jest.fn((key: string) => {
        if (key === "file") return file;
        if (key === "bucketName") return "song";
        return null;
      });

      await uploadFileToR2(formData);

      expect(PutObjectCommand).toHaveBeenCalledWith(
        expect.not.objectContaining({ ACL: expect.anything() })
      );
    });
  });

  describe("deleteFileFromR2", () => {
    it("deletes file successfully", async () => {
      (requireAdmin as jest.Mock).mockResolvedValue(true);
      (s3Client.send as jest.Mock).mockResolvedValue({});

      const result = await deleteFileFromR2("song", "file-key");

      expect(requireAdmin).toHaveBeenCalled();
      expect(s3Client.send).toHaveBeenCalled();
      expect(result.success).toBe(true);
    });

    it("fails if params missing", async () => {
      (requireAdmin as jest.Mock).mockResolvedValue(true);

      const result = await deleteFileFromR2("song", "");

      expect(result.success).toBe(false);
      expect(result.error).toBe("バケット名とファイルパスは必須です");
    });

    it("fails if bucket name is invalid", async () => {
      (requireAdmin as jest.Mock).mockResolvedValue(true);

      const result = await deleteFileFromR2("invalid" as never, "file-key");

      expect(result.success).toBe(false);
      expect(result.error).toBe("不正なバケット名です");
      expect(s3Client.send).not.toHaveBeenCalled();
    });

    it("fails if filePath contains path traversal or separators", async () => {
      (requireAdmin as jest.Mock).mockResolvedValue(true);

      const result = await deleteFileFromR2("song", "../secret.mp3");

      expect(result.success).toBe(false);
      expect(s3Client.send).not.toHaveBeenCalled();
    });
  });

  describe("uploadAvatarToR2", () => {
    beforeEach(() => {
      process.env.R2_IMAGE_URL = "https://img.example.com";
    });

    it("fails if user is not authenticated", async () => {
      (getServerUser as jest.Mock).mockResolvedValue({
        data: { user: null },
        error: null,
      });

      const file = {
        name: "avatar.png",
        type: "image/png",
        size: 1024,
        arrayBuffer: jest.fn().mockResolvedValue(new ArrayBuffer(8)),
      } as unknown as File;
      const formData = new FormData();
      formData.get = jest.fn((key: string) => (key === "file" ? file : null));

      const result = await uploadAvatarToR2(formData);

      expect(result.success).toBe(false);
      expect(result.error).toBe("ログインが必要です");
      expect(s3Client.send).not.toHaveBeenCalled();
      expect(requireAdmin).not.toHaveBeenCalled();
    });

    it("uploads avatar into image bucket with server-derived avatar-{userId} prefix", async () => {
      (getServerUser as jest.Mock).mockResolvedValue({
        data: { user: { id: "user-123" } },
        error: null,
      });
      (s3Client.send as jest.Mock).mockResolvedValue({});

      const file = {
        name: "my avatar.png",
        type: "image/png",
        size: 1024,
        arrayBuffer: jest.fn().mockResolvedValue(new ArrayBuffer(8)),
      } as unknown as File;
      const formData = new FormData();
      formData.get = jest.fn((key: string) => {
        if (key === "file") return file;
        if (key === "bucketName") return "song";
        if (key === "fileNamePrefix") return "avatar-other-user";
        return null;
      });

      const result = await uploadAvatarToR2(formData);

      expect(requireAdmin).not.toHaveBeenCalled();
      expect(result.success).toBe(true);
      expect(result.url).toMatch(
        /^https:\/\/img\.example\.com\/avatar-user-123-.*-\d+\.png$/
      );
      expect(PutObjectCommand).toHaveBeenCalledWith(
        expect.objectContaining({
          Bucket: "image",
          Key: expect.stringMatching(/^avatar-user-123-.*-\d+\.png$/),
        })
      );
    });
  });

  describe("deleteAvatarFromR2", () => {
    it("fails if user is not authenticated", async () => {
      (getServerUser as jest.Mock).mockResolvedValue({
        data: { user: null },
        error: null,
      });

      const result = await deleteAvatarFromR2("avatar-user-123-pic-1.png");

      expect(result.success).toBe(false);
      expect(result.error).toBe("ログインが必要です");
      expect(s3Client.send).not.toHaveBeenCalled();
    });

    it("deletes own avatar successfully without requiring admin", async () => {
      (getServerUser as jest.Mock).mockResolvedValue({
        data: { user: { id: "user-123" } },
        error: null,
      });
      (s3Client.send as jest.Mock).mockResolvedValue({});

      const result = await deleteAvatarFromR2("avatar-user-123-pic-1.png");

      expect(requireAdmin).not.toHaveBeenCalled();
      expect(result.success).toBe(true);
      expect(DeleteObjectCommand).toHaveBeenCalledWith({
        Bucket: "image",
        Key: "avatar-user-123-pic-1.png",
      });
    });

    it("rejects deleting another user's avatar or non-avatar key", async () => {
      (getServerUser as jest.Mock).mockResolvedValue({
        data: { user: { id: "user-123" } },
        error: null,
      });

      const otherUserResult = await deleteAvatarFromR2(
        "avatar-other-user-pic-1.png"
      );
      const songImageResult = await deleteAvatarFromR2("image-cover-1.png");

      expect(otherUserResult.success).toBe(false);
      expect(songImageResult.success).toBe(false);
      expect(s3Client.send).not.toHaveBeenCalled();
    });

    it("rejects path traversal keys", async () => {
      (getServerUser as jest.Mock).mockResolvedValue({
        data: { user: { id: "user-123" } },
        error: null,
      });

      const result = await deleteAvatarFromR2("avatar-user-123-../secret.png");

      expect(result.success).toBe(false);
      expect(s3Client.send).not.toHaveBeenCalled();
    });
  });
});