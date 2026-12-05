import json
from datetime import datetime
from pathlib import Path

DATA_FILE = Path(__file__).resolve().parent.parent / "data" / "events.json"


def fetch_new_events() -> list[dict]:
    """
    在此串接官方 RSS / 官網 HTML 解析邏輯，回傳符合格式的新場次陣列。
    範例格式：
    {
        "id": "unique-event-slug",
        "title": "活動名稱",
        "category": "anime" | "cosplay" | "jpop",
        "stageLabel": "開演 / 開場",
        "targetIso": "2027-02-14T18:00:00+09:00",
        "localTimezone": "Asia/Tokyo",
        "venue": "場館名稱",
        "city": "東京",
        "country": "JP",
        "mapQuery": "Google Maps 搜尋關鍵字",
        "note": "備註資訊"
    }
    """
    return []


def validate_and_merge():
    existing = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    merged_map = {item["id"]: item for item in existing}

    for item in fetch_new_events():
        # 驗證 ISO-8601 時區格式是否合法
        dt = datetime.fromisoformat(item["targetIso"])
        if dt.tzinfo is None:
            raise ValueError(f"活動 {item['id']} 缺少時區偏移量: {item['targetIso']}")
        merged_map[item["id"]] = item

    sorted_events = sorted(
        merged_map.values(),
        key=lambda x: datetime.fromisoformat(x["targetIso"]).timestamp(),
    )

    DATA_FILE.write_text(
        json.dumps(sorted_events, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"驗證完成，共 {len(sorted_events)} 筆活動資料。")


if __name__ == "__main__":
    validate_and_merge()
  
