"""Story intent recorded before a benchmark. Never used to drive the CPU."""

EXPECTATIONS = ("favored", "underdog", "even", "open")
TIERS = ("beginner", "underdog", "competitor", "elite", "master", "boss")


def require_text(data, *fields):
    for field in fields:
        if not isinstance(data.get(field), str) or not data[field].strip():
            raise ValueError(f"Missing text for {field}")


def validate_story(story, profile):
    if (not isinstance(story, dict) or story.get("format") != "fighter-story/1"
            or story.get("id") != profile["id"]):
        raise ValueError("Expected fighter-story/1 for " + profile["id"])
    require_text(story, "title", "role", "scene", "strength", "vulnerability")
    if story.get("expectation") not in EXPECTATIONS:
        raise ValueError("Choose favored, underdog, even or open")
    if "target" in story:
        target = story["target"]
        if not isinstance(target, dict) or target.get("tier") not in TIERS:
            raise ValueError("Choose a strength tier from " + ", ".join(TIERS))
        low, high = target.get("minWins"), target.get("maxWins")
        if type(low) is not int or type(high) is not int or not 0 <= low <= high <= 10:
            raise ValueError("Expected whole wins with 0 <= minWins <= maxWins <= 10")
        require_text(target, "rationale", "styleCheck")
    return story
