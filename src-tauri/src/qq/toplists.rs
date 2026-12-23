use anyhow::Result;
use serde_json::{json, Value};

use crate::error::AppError;
use crate::netease::parser::ensure_https;

use super::client::QqClient;
use super::models::{QqToplistCard, QqToplistDetail, QqTrack};
use super::parser::{json_to_i64, parse_qq_track};

fn sanitize_intro(raw: &str) -> String {
    raw.replace("<br>", "\n")
        .replace("<br/>", "\n")
        .replace("<br />", "\n")
        .trim()
        .to_string()
}

/// Parse official QQ Music toplist cards returned by `musicToplist.ToplistInfoServer.GetAll`.
pub fn parse_qq_toplists(json: &Value) -> Vec<QqToplistCard> {
    let Some(groups) = json.pointer("/req_0/data/group").and_then(|v| v.as_array()) else {
        return Vec::new();
    };

    let mut out = Vec::new();
    for group in groups {
        let group_name = group
            .get("groupName")
            .and_then(|v| v.as_str())
            .unwrap_or("官方榜")
            .trim()
            .to_string();
        let Some(list) = group.get("toplist").and_then(|v| v.as_array()) else {
            continue;
        };

        for entry in list {
            let top_id = json_to_i64(entry.get("topId"));
            if top_id <= 0 || out.iter().any(|c: &QqToplistCard| c.top_id == top_id) {
                continue;
            }
            let title = entry
                .get("title")
                .or_else(|| entry.get("titleDetail"))
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .unwrap_or("QQ 音乐排行榜")
                .to_string();
            let period = entry
                .get("period")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim()
                .to_string();
            let update_tips = entry
                .get("updateTips")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim()
                .to_string();
            let cover_url = entry
                .get("frontPicUrl")
                .or_else(|| entry.get("headPicUrl"))
                .or_else(|| entry.get("mbFrontPicUrl"))
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(ensure_https)
                .unwrap_or_default();
            let listen_num = json_to_i64(entry.get("listenNum"));

            out.push(QqToplistCard {
                top_id,
                title,
                period,
                update_tips,
                cover_url,
                group_name: group_name.clone(),
                listen_num,
            });
        }
    }

    out
}

/// Parse official QQ Music toplist detail returned by `musicToplist.ToplistInfoServer.GetDetail`.
pub fn parse_qq_toplist_detail(top_id: i64, json: &Value) -> Option<QqToplistDetail> {
    if json.pointer("/req_0/code").and_then(|v| v.as_i64()) != Some(0) {
        return None;
    }

    let info = json.pointer("/req_0/data/data");
    let tracks: Vec<QqTrack> = json
        .pointer("/req_0/data/songInfoList")
        .and_then(|v| v.as_array())
        .map(|arr| arr.iter().filter_map(parse_qq_track).collect())
        .unwrap_or_default();

    let title = info
        .and_then(|d| d.get("title").or_else(|| d.get("titleDetail")))
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("QQ 音乐排行榜")
        .to_string();
    let period = info
        .and_then(|d| d.get("period"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string();
    let update_tips = info
        .and_then(|d| d.get("updateTips"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string();
    let cover_url = info
        .and_then(|d| {
            d.get("frontPicUrl")
                .or_else(|| d.get("headPicUrl"))
                .or_else(|| d.get("mbFrontPicUrl"))
        })
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(ensure_https)
        .unwrap_or_default();
    let description = info
        .and_then(|d| d.get("intro"))
        .and_then(|v| v.as_str())
        .map(sanitize_intro)
        .unwrap_or_default();
    let listen_num = json_to_i64(info.and_then(|d| d.get("listenNum")));
    let total_num_raw = json_to_i64(info.and_then(|d| d.get("totalNum")));
    let total_num = if total_num_raw > 0 {
        total_num_raw
    } else {
        tracks.len() as i64
    };

    Some(QqToplistDetail {
        toplist: QqToplistCard {
            top_id,
            title,
            period,
            update_tips,
            cover_url,
            group_name: "巅峰榜".into(),
            listen_num,
        },
        description,
        total_num,
        tracks,
    })
}

impl QqClient {
    /// Fetch official QQ Music toplist summaries (`GetAll`). Public read-only endpoint.
    pub async fn get_toplists(&self) -> Result<Vec<QqToplistCard>> {
        let res = self
            .musicu_post(
                json!({
                    "comm": { "ct": 24, "cv": 0 },
                    "req_0": {
                        "module": "musicToplist.ToplistInfoServer",
                        "method": "GetAll",
                        "param": {}
                    }
                }),
                None,
            )
            .await?;

        Ok(parse_qq_toplists(&res))
    }

    /// Fetch official QQ Music toplist tracklist (`GetDetail`). Public read-only endpoint.
    pub async fn get_toplist_detail(
        &self,
        top_id: i64,
        period: Option<&str>,
        limit: i64,
    ) -> Result<QqToplistDetail> {
        if top_id <= 0 {
            return Err(AppError::InvalidInput("排行榜编号无效".into()).into());
        }

        let res = self
            .musicu_post(
                json!({
                    "comm": { "ct": 24, "cv": 0 },
                    "req_0": {
                        "module": "musicToplist.ToplistInfoServer",
                        "method": "GetDetail",
                        "param": {
                            "topId": top_id,
                            "offset": 0,
                            "num": limit.clamp(10, 100),
                            "period": period.unwrap_or("").trim()
                        }
                    }
                }),
                None,
            )
            .await?;

        parse_qq_toplist_detail(top_id, &res)
            .ok_or_else(|| AppError::Network("获取 QQ 音乐排行榜详情失败".into()).into())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_qq_toplists_and_detail_with_html_intro_sanitized() {
        let all_json = json!({
            "req_0": {
                "code": 0,
                "data": {
                    "group": [
                        {
                            "groupName": "巅峰榜",
                            "toplist": [
                                {
                                    "topId": 26,
                                    "title": "热歌榜",
                                    "period": "2026-12-23",
                                    "updateTips": "每日更新",
                                    "frontPicUrl": "http://y.gtimg.cn/music/photo_new/T003R300x300M000003VK5im0iym31.jpg",
                                    "listenNum": 19800000
                                },
                                {
                                    "topId": 62,
                                    "title": "飙升榜",
                                    "period": "2026-12-23",
                                    "updateTips": "每日更新",
                                    "frontPicUrl": "http://y.gtimg.cn/music/photo_new/T003R300x300M000004AkVDQ0Z8boU.jpg"
                                }
                            ]
                        }
                    ]
                }
            }
        });
        let list = parse_qq_toplists(&all_json);
        assert_eq!(list.len(), 2);
        assert_eq!(list[0].top_id, 26);
        assert_eq!(list[0].title, "热歌榜");
        assert!(list[0].cover_url.starts_with("https://"));
        assert_eq!(list[0].group_name, "巅峰榜");

        let detail_json = json!({
            "req_0": {
                "code": 0,
                "data": {
                    "data": {
                        "title": "热歌榜",
                        "period": "2026-12-23",
                        "updateTips": "每日更新",
                        "totalNum": 300,
                        "intro": "1.榜单定义：热度前300首。<br>2.更新频率：每日更新",
                        "frontPicUrl": "http://y.gtimg.cn/music/photo_new/T003R300x300M000003VK5im0iym31.jpg"
                    },
                    "songInfoList": [{
                        "id": 1251167,
                        "mid": "0029Zemv0kR1ur",
                        "title": "葡萄成熟时",
                        "interval": 276,
                        "singer": [{"mid": "003Nz2So3XXYek", "name": "陈奕迅"}],
                        "album": {"mid": "000123", "name": "U87"},
                        "file": {"media_mid": "0029Zemv0kR1ur", "size_flac": 100},
                        "pay": {"pay_play": 1}
                    }]
                }
            }
        });
        let detail = parse_qq_toplist_detail(26, &detail_json).unwrap();
        assert_eq!(detail.toplist.title, "热歌榜");
        assert_eq!(detail.total_num, 300);
        assert!(!detail.description.contains("<br>"));
        assert_eq!(detail.tracks.len(), 1);
        assert_eq!(detail.tracks[0].singers[0].singer_mid, "003Nz2So3XXYek");
    }
}
