// Data contoh produk. bikinProduk() meniru objek dari Sequelize (punya toJSON dan update).
const bikinProduk = (ubah = {}) => {
  const data = {
    id: 1,
    nama: 'Kripik Apel Malang 100 g',
    kategori: 'Kripik buah',
    deskripsi: 'Irisan apel Malang yang renyah dengan rasa manis alami.',
    harga: 28000,
    stok: 40,
    foto: null,
    keunggulan: 'renyah dan manis alami',
    targetPembeli: 'ibu rumah tangga',
    userId: 1,
    ...ubah,
  };
  return { ...data, toJSON: () => data, update: async (baru) => bikinProduk({ ...data, ...baru }) };
};

const apel = bikinProduk();
const melon = bikinProduk({ id: 6, nama: 'Kripik Melon 100 g', deskripsi: 'Melon manis lembut.', harga: 27000, stok: 0, keunggulan: null, targetPembeli: null });
const jambu = bikinProduk({ id: 5, nama: 'Kripik Jambu Biji 100 g', deskripsi: 'Segar dan ringan.', harga: 24000, stok: 12 });

module.exports = {
  bikinProduk,
  apel,
  melon,
  jambu,
  daftarProduk: [apel, jambu, melon],
  produkBaru: { nama: 'Kripik Uji 100 g', harga: 15000, stok: 5, keunggulan: 'renyah', targetPembeli: 'pelajar' },
};
