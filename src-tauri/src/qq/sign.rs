use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};

/// Minimal zero-dependency RFC 3174 SHA-1 used exclusively for QQ Music's `zzc` request signature.
pub(crate) fn sha1(data: &[u8]) -> [u8; 20] {
    let mut h0: u32 = 0x6745_2301;
    let mut h1: u32 = 0xEFCD_AB89;
    let mut h2: u32 = 0x98BA_DCFE;
    let mut h3: u32 = 0x1032_5476;
    let mut h4: u32 = 0xC3D2_E1F0;

    let bit_len = (data.len() as u64).wrapping_mul(8);
    let mut padded = Vec::with_capacity(data.len() + 72);
    padded.extend_from_slice(data);
    padded.push(0x80);
    while (padded.len() % 64) != 56 {
        padded.push(0);
    }
    padded.extend_from_slice(&bit_len.to_be_bytes());

    let (chunks, _) = padded.as_chunks::<64>();
    for chunk in chunks {
        let mut w = [0u32; 80];
        for (i, slot) in w.iter_mut().enumerate().take(16) {
            let off = i * 4;
            *slot =
                u32::from_be_bytes([chunk[off], chunk[off + 1], chunk[off + 2], chunk[off + 3]]);
        }
        for i in 16..80 {
            w[i] = (w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16]).rotate_left(1);
        }

        let (mut a, mut b, mut c, mut d, mut e) = (h0, h1, h2, h3, h4);
        for (i, &word) in w.iter().enumerate() {
            let (f, k) = match i {
                0..=19 => ((b & c) | ((!b) & d), 0x5A82_7999),
                20..=39 => (b ^ c ^ d, 0x6ED9_EBA1),
                40..=59 => ((b & c) | (b & d) | (c & d), 0x8F1B_BCDC),
                _ => (b ^ c ^ d, 0xCA62_C1D6),
            };
            let temp = a
                .rotate_left(5)
                .wrapping_add(f)
                .wrapping_add(e)
                .wrapping_add(k)
                .wrapping_add(word);
            e = d;
            d = c;
            c = b.rotate_left(30);
            b = a;
            a = temp;
        }

        h0 = h0.wrapping_add(a);
        h1 = h1.wrapping_add(b);
        h2 = h2.wrapping_add(c);
        h3 = h3.wrapping_add(d);
        h4 = h4.wrapping_add(e);
    }

    let mut out = [0u8; 20];
    for (i, word) in [h0, h1, h2, h3, h4].iter().enumerate() {
        out[i * 4..i * 4 + 4].copy_from_slice(&word.to_be_bytes());
    }
    out
}

/// QQ Music `u6.y.qq.com/cgi-bin/musics.fcg` `zzc` request signature.
pub fn zzc_sign(payload: &str) -> String {
    const PART_1_INDEXES: [usize; 8] = [23, 14, 6, 36, 16, 40, 7, 19];
    const PART_2_INDEXES: [usize; 8] = [16, 1, 32, 12, 19, 27, 8, 5];
    const SCRAMBLE_VALUES: [u8; 20] = [
        89, 39, 179, 150, 218, 82, 58, 252, 177, 52, 186, 123, 120, 64, 242, 133, 143, 161, 121,
        179,
    ];

    let digest = sha1(payload.as_bytes());
    let hex_upper = hex::encode_upper(digest);
    let hex_bytes = hex_upper.as_bytes();

    // Index 40 is intentionally out of bounds on the 40-char SHA-1 hex (JS returns empty string)
    let part1: String = PART_1_INDEXES
        .iter()
        .filter_map(|&idx| hex_bytes.get(idx).map(|&b| b as char))
        .collect();
    let part2: String = PART_2_INDEXES
        .iter()
        .filter_map(|&idx| hex_bytes.get(idx).map(|&b| b as char))
        .collect();

    let mut scrambled = [0u8; 20];
    for i in 0..20 {
        scrambled[i] = SCRAMBLE_VALUES[i] ^ digest[i];
    }

    let b64: String = BASE64
        .encode(scrambled)
        .chars()
        .filter(|&c| c != '/' && c != '+' && c != '=')
        .collect();

    format!("zzc{part1}{b64}{part2}").to_ascii_lowercase()
}

/// Tencent `hash33` used for `ptqrtoken` (seed `0`) and `g_tk` (seed `5381`).
pub fn hash33(s: &str, seed: i64) -> i64 {
    let mut e = seed;
    for b in s.bytes() {
        e = e.wrapping_add(e << 5).wrapping_add(i64::from(b));
    }
    e & 0x7fff_ffff
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sha1_matches_rfc3174_test_vectors() {
        assert_eq!(
            hex::encode(sha1(b"")),
            "da39a3ee5e6b4b0d3255bfef95601890afd80709"
        );
        assert_eq!(
            hex::encode(sha1(b"abc")),
            "a9993e364706816aba3e25717850c26c9cd0d89d"
        );
        assert_eq!(
            hex::encode(sha1(
                b"abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq"
            )),
            "84983e441c3bd26ebaae4aa1f95129e5e54670f1"
        );
    }

    #[test]
    fn zzc_sign_produces_expected_prefix_and_stable_vector() {
        let sig_num = zzc_sign(r#"{"comm":{"ct":19,"cv":1859}}"#);
        assert!(sig_num.starts_with("zzc"));
        assert!(sig_num
            .chars()
            .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit()));
        assert_eq!(sig_num, "zzc01e95e5rcdlenv0h7ruvbryxavstqv43i55b25008");

        let sig_str = zzc_sign(r#"{"comm":{"ct":"19","cv":"1859"}}"#);
        assert_eq!(sig_str, "zzc91d16bdkxgjtr92xevqofus13kfumbgzzw60efd9ca");
    }

    #[test]
    fn hash33_matches_ptqrtoken_and_gtk_seeds() {
        assert_eq!(hash33("", 0), 0);
        assert_eq!(hash33("", 5381), 5381);
        // 97 * 33^2 + 98 * 33 + 99 = 108966
        assert_eq!(hash33("abc", 0), 108_966);
        // (((5381 * 33 + 97) * 33 + 98) * 33 + 99) = 193485963
        assert_eq!(hash33("abc", 5381), 193_485_963);
    }
}
