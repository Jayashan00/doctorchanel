// Demo photography: free stock photos from Pexels (pexels.com/license), loaded from Pexels' servers.
// They are placeholders. Upload the real doctors' photos and your own clinic pictures in Admin.
export const px = (id, w = 600, h) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}${h ? `&h=${h}&fit=crop` : ''}`;
export const HERO = [7659566, 14797855, 7108334, 4031503];
export const SERVICE = { book: 7108346, medicine: 4169384, pharmacy: 14797864, lab: 8600447 };
export const medImg = (m) => (m && m.img) || px(['tab', 'cap'].includes(m && m.form) ? 5207333 : 4169384, 160, 160);
// Source pages, for credit and for checking each picture.
export const CREDITS = {
  6762876: 'Usman Yousaf', 6762862: 'Usman Yousaf', 38250861: 'Ab Pixels', 32254665: 'Pexels contributor', 38618414: 'Hiếu Lê',
  7659566: 'Thirdman', 14797855: 'World Sikh Organization of Canada', 14797864: 'World Sikh Organization of Canada', 7108334: 'Pavel Danilyuk', 7108346: 'Pavel Danilyuk',
  4031503: 'Edward Jenner', 8600447: 'Towfiqu barbhuiya', 4169384: 'Pexels contributor', 5207333: 'Pexels contributor',
};
