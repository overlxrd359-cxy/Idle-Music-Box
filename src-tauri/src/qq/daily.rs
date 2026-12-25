use anyhow::Result;
use serde_json::{json, Value};

use crate::error::AppError;
use crate::netease::parser::ensure_https;

use super::client::QqClient;
use super::models::QqPlaylistDetail;
use super::mutations::build_write_comm;
use super::parser::json_to_i64;

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct QqDailyCardRef {
    pub dissid: i64,
    pub title: String,
    pub cover_url: String,
}

/// Extract the personalized "每日30首" (Daily 30) playlist reference from QQ Music's
/// `music.recommend.RecommendFeed.get_recommend_feed` response.
pub(crate) fn extract_daily_recommend_card(feed_res: &Value) -> Option<QqDailyCardRef> {
    let shelves = feed_res.pointer("/req_0/data/v_shelf")?.as_array()?;
    let mut fallback_title_match: Option<QqDailyCardRef> = None;

    for shelf in shelves {
        let Some(niches) = shelf.get("v_niche").and_then(|v| v.as_array()) else {
            continue;
        };
        for niche in niches {
            let Some(cards) = niche.get("v_card").and_then(|v| v.as_array()) else {
                continue;
            };
            for card in cards {
                let dissid = json_to_i64(card.get("id"));
                if dissid <= 0 {
                    continue;
                }
                let title = card
                    .get("title")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .trim();
                let subtype = json_to_i64(card.get("subtype"));
                let dirid = card
                    .pointer("/miscellany/dirid")
                    .and_then(|v| v.as_str())
                    .unwrap_or("");
                let cover_url =
                    ensure_https(card.get("cover").and_then(|v| v.as_str()).unwrap_or(""));

                let candidate = QqDailyCardRef {
                    dissid,
                    title: if title.is_empty() {
                        "每日 30 首".to_string()
                    } else {
                        title.to_string()
                    },
                    cover_url,
                };

                if subtype == 510 || dirid == "202" || title.contains("每日30首") {
                    return Some(candidate);
                }
                if fallback_title_match.is_none()
                    && (title.contains("每日推荐") || title.contains("今日私享"))
                {
                    fallback_title_match = Some(candidate);
                }
            }
        }
    }

    fallback_title_match
}

impl QqClient {
    /// Fetch the logged-in user's personalized QQ Music Daily 30 recommended tracks.
    pub async fn get_daily_tracks(&self) -> Result<QqPlaylistDetail> {
        let Some(sess) = self.active_session() else {
            return Err(
                AppError::AuthExpired("请先扫码登录 QQ 音乐后查看「每日 30 首」".into()).into(),
            );
        };

        let cookie = Self::build_session_cookie_header(&sess);
        let feed_res = self
            .musicu_post(
                json!({
                    "comm": build_write_comm(&sess),
                    "req_0": {
                        "module": "music.recommend.RecommendFeed",
                        "method": "get_recommend_feed",
                        "param": {
                            "direction": 0,
                            "page": 1,
                            "v_cache": [],
                            "v_uniq": [],
                            "s_num": 0
                        }
                    }
                }),
                Some(&cookie),
            )
            .await?;

        let req_code = feed_res.pointer("/req_0/code").and_then(|v| v.as_i64());
        if matches!(req_code, Some(1000 | 1001 | 104400 | 200001 | 40001)) {
            return Err(AppError::AuthExpired("QQ 音乐登录态已失效，请重新扫码登录".into()).into());
        }

        let card = extract_daily_recommend_card(&feed_res).ok_or_else(|| {
            AppError::Network("暂未在 QQ 音乐推荐流中找到「每日 30 首」，请稍后再试".into())
        })?;

        let mut detail = self.get_playlist_detail(card.dissid).await?;
        if detail.playlist.cover_url.is_empty() && !card.cover_url.is_empty() {
            detail.playlist.cover_url = card.cover_url;
        }
        if detail.playlist.title.trim().is_empty() {
            detail.playlist.title = card.title;
        }
        Ok(detail)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_daily_30_card_by_subtype_dirid_and_title() {
        let sample = json!({
            "code": 0,
            "req_0": {
                "code": 0,
                "data": {
                    "v_shelf": [
                        {
                            "title_content": "为你推荐",
                            "v_niche": [
                                {
                                    "v_card": [
                                        {
                                            "id": "99",
                                            "title": "猜你喜欢",
                                            "subtype": 100
                                        },
                                        {
                                            "id": "8986620973",
                                            "title": "每日30首",
                                            "subtype": 510,
                                            "cover": "http://y.gtimg.cn/music/photo_new/daily.jpg",
                                            "miscellany": { "dirid": "202" }
                                        }
                                    ]
                                }
                            ]
                        }
                    ]
                }
            }
        });

        let found = extract_daily_recommend_card(&sample).expect("daily card");
        assert_eq!(found.dissid, 8986620973);
        assert_eq!(found.title, "每日30首");
        assert_eq!(
            found.cover_url,
            "https://y.gtimg.cn/music/photo_new/daily.jpg"
        );
    }

    #[test]
    fn returns_none_when_feed_lacks_valid_daily_card() {
        let empty = json!({
            "code": 0,
            "req_0": {
                "code": 0,
                "data": {
                    "v_shelf": [
                        {
                            "v_niche": [
                                {
                                    "v_card": [
                                        { "id": "not-a-number", "title": "每日30首", "subtype": 510 },
                                        { "id": "12345", "title": "百万收藏", "subtype": 20 }
                                    ]
                                }
                            ]
                        }
                    ]
                }
            }
        });
        assert!(extract_daily_recommend_card(&empty).is_none());
    }
}
