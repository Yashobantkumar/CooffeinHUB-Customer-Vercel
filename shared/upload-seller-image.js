import { httpsCallable, httpsCallableFromURL } from 'firebase/functions';

/** Pass the signed-in seller app's asia-south1 Functions instance and selected File. */
export async function uploadSellerImage(functions, { collection, id, field = 'image', file, alt = '' }, apiOrigin) {
  if (!(file instanceof Blob) || !file.size || file.size > 5 * 1024 * 1024) throw new Error('Select an image up to 5 MiB.');
  const base64 = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => resolve(reader.result.slice(reader.result.indexOf(',') + 1));
    reader.readAsDataURL(file);
  });
  const options = { timeout: 95000 };
  const upload = apiOrigin
    ? httpsCallableFromURL(functions, new URL('/api/uploadSellerImage', apiOrigin).href, options)
    : httpsCallable(functions, 'uploadSellerImage', options);
  return (await upload({ collection, id, field, alt, base64 })).data;
}
