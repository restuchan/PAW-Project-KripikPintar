// Data contoh akun untuk test. Password tidak disimpan: cocokPassword di-stub.
const bikinUser = (ubah = {}) => ({
  id: 1,
  username: 'pemilik',
  role: 'pemilik',
  password: '$2a$10$hash-contoh',
  cocokPassword: async () => true,
  ...ubah,
});

module.exports = {
  bikinUser,
  pemilik: bikinUser(),
  pembeli: bikinUser({ id: 2, username: 'pembeli', role: 'pembeli' }),
  loginPemilik: { username: 'pemilik', password: 'rahasia-test', role: 'pemilik' },
  loginPembeli: { username: 'pembeli', password: 'pembeli123', role: 'pembeli' },
  daftarBaru: { username: 'budi_01', password: 'rahasia1' },
};
