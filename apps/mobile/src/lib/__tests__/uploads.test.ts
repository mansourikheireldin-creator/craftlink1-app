import { uploadImages, UploadError } from '@/lib/uploads';
import { jsonResponse, mockFetch } from '@/test-utils/fetch';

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
