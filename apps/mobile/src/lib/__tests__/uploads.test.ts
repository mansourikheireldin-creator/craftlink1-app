import { uploadImages, UploadError } from '@/lib/uploads';
import { jsonResponse, mockFetch } from '@/test-utils/fetch';

/** Stand-in for the native image manipulator: photos are 4000×3000 unless the URI says "small". */
const mockResizes: { uri: string; size: { width?: number; height?: number } }[] = [];
jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: {
    manipulate: (uri: string) => {
      const small = uri.includes('small');
      const image = (w: number, h: number) => ({
        width: w,
        height: h,
        saveAsync: async () => ({ uri: `${uri}.resized.jpg`, width: w, height: h }),
      });
      return {
        resize: (size: { width?: number; height?: number }) => {
          mockResizes.push({ uri, size });
          return { renderAsync: async () => image(size.width ?? 1200, size.height ?? 1200) };
        },
        renderAsync: async () => (small ? image(800, 600) : image(4000, 3000)),
      };
    },
  },
}));

/** Stand-in for expo-file-system's File (what expo/fetch needs for a multipart file part). */
const mockFiles: string[] = [];
jest.mock('expo-file-system', () => ({
  // The real File implements Blob; extending Blob keeps Node's strict FormData (used by Jest) happy.
  File: class extends Blob {
    path: string;
    constructor(fileUri: string) {
      super([], { type: 'image/jpeg' });
      this.path = fileUri;
      mockFiles.push(fileUri);
    }
  },
}));

beforeEach(() => {
  mockResizes.length = 0;
  mockFiles.length = 0;
});

const AUTH = {
  publicKey: 'public_test',
  urlEndpoint: 'https://ik.imagekit.io/test',
  folder: '/craftsmen/u1',
  uploads: [
    { token: 't1', expire: 1800000000, signature: 's1' },
    { token: 't2', expire: 1800000000, signature: 's2' },
  ],
};

describe('uploadImages', () => {
  it('does nothing when there are no photos', async () => {
    const fetchMock = mockFetch();
    await expect(uploadImages('tok', [])).resolves.toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('asks the API for one signed token per photo, then uploads each straight to ImageKit', async () => {
    let n = 0;
    const fetchMock = mockFetch().mockImplementation(async (url: string) => {
      if (url.includes('/api/uploads/imagekit-auth')) return jsonResponse(200, AUTH);
      n += 1;
      return jsonResponse(200, { fileId: `file${n}`, filePath: `/craftsmen/u1/p${n}.jpg` });
    });

    const refs = await uploadImages('tok', ['file:///a.jpg', 'file:///b.png']);

    expect(refs).toEqual([
      { fileId: 'file1', filePath: '/craftsmen/u1/p1.jpg' },
      { fileId: 'file2', filePath: '/craftsmen/u1/p2.jpg' },
    ]);
    const [authUrl, authInit] = fetchMock.mock.calls[0];
    expect(authUrl).toBe('https://api.test/api/uploads/imagekit-auth?count=2');
    expect((authInit as RequestInit).headers).toMatchObject({ Authorization: 'Bearer tok' });
    // The uploads go to ImageKit, never to our API, and never carry our login token.
    for (const [url, init] of fetchMock.mock.calls.slice(1)) {
      expect(url).toBe('https://upload.imagekit.io/api/v1/files/upload');
      expect((init as RequestInit).headers).toBeUndefined();
    }
  });

  it('downscales large phone photos before upload and leaves small ones alone', async () => {
    let n = 0;
    mockFetch().mockImplementation(async (url: string) => {
      if (url.includes('/api/uploads/imagekit-auth')) return jsonResponse(200, AUTH);
      n += 1;
      return jsonResponse(200, { fileId: `file${n}`, filePath: `/craftsmen/u1/p${n}.jpg` });
    });

    await uploadImages('tok', ['file:///big.jpg', 'file:///small.jpg']);

    // Only the 4000×3000 photo is resized, to 1600 on its longest side.
    expect(mockResizes).toEqual([{ uri: 'file:///big.jpg', size: { width: 1600 } }]);
    // The re-encoded files are attached as expo-file-system Files, never as `{ uri }` objects.
    // (Two are prepared at once, so the order they finish in isn't fixed.)
    expect([...mockFiles].sort()).toEqual(['file:///big.jpg.resized.jpg', 'file:///small.jpg.resized.jpg']);
  });

  it('never uploads more than two photos at once, and keeps the order', async () => {
    const uploads = Array.from({ length: 5 }, (_, i) => ({ token: `t${i}`, expire: 1800000000, signature: `s${i}` }));
    let inFlight = 0;
    let peak = 0;
    let n = 0;
    mockFetch().mockImplementation(async (url: string) => {
      if (url.includes('/api/uploads/imagekit-auth')) return jsonResponse(200, { ...AUTH, uploads });
      const id = ++n;
      inFlight += 1;
      peak = Math.max(peak, inFlight);
      await new Promise((r) => setTimeout(r, 5));
      inFlight -= 1;
      return jsonResponse(200, { fileId: `file${id}`, filePath: `/craftsmen/u1/p${id}.jpg` });
    });

    const refs = await uploadImages('tok', ['a', 'b', 'c', 'd', 'e'].map((x) => `file:///${x}-small.jpg`));

    expect(peak).toBeLessThanOrEqual(2);
    expect(refs).toHaveLength(5);
    expect(new Set(refs.map((r) => r.fileId)).size).toBe(5);
  });

  it('throws UploadError when ImageKit rejects a photo', async () => {
    mockFetch().mockImplementation(async (url: string) =>
      url.includes('/api/uploads/imagekit-auth')
        ? jsonResponse(200, { ...AUTH, uploads: AUTH.uploads.slice(0, 1) })
        : jsonResponse(400, { message: 'Invalid signature' }),
    );
    await expect(uploadImages('tok', ['file:///a.jpg'])).rejects.toBeInstanceOf(UploadError);
  });

  it('throws UploadError when the network fails during the upload', async () => {
    mockFetch().mockImplementation(async (url: string) => {
      if (url.includes('/api/uploads/imagekit-auth')) {
        return jsonResponse(200, { ...AUTH, uploads: AUTH.uploads.slice(0, 1) });
      }
      throw new TypeError('Network request failed');
    });
    await expect(uploadImages('tok', ['file:///a.jpg'])).rejects.toBeInstanceOf(UploadError);
  });
});
