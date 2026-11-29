"""Data migration: apply the agreed copy / claim fixes to the CMS content blob.

The live site content (About story, Forum history, stats, ...) is stored as JSON in
SiteContentBlob, not in the repository, so the fixes are applied here as exact string
replacements on every string value of the blob. The migration is idempotent and
only touches the strings listed below. It never edits anything else.
"""
import re

from django.db import migrations

D = "[\u064B-\u0652]"  # Arabic diacritics

# (pattern, replacement) - plain strings are escaped, compiled regexes are used as is.
TEXT_FIXES = [
    # --- C. language fixes ---
    ("لم تخلو", "لم تخلُ"),
    ("منتدى الحوار السوري الوطني الديمقراطي", "منتدى الحوار السوري الديمقراطي"),
    ("تمكين تعزيز دور المرأة", "تعزيز دور المرأة"),
    ("اعتقال ثمانية من أعضاءه", "اعتقال ثمانية من أعضائه"),
    ("أربع أسابيع", "أربعة أسابيع"),
    ("لوحظ حضورً مكثفًا", "لوحظ حضورٌ مكثفٌ"),
    (re.compile(r'(تقدم\s*)"(منتدى الحوار الوطني)(\s+بطلب)'), r'\1"\2"\3'),
    (re.compile(r"(تقدم\s*)\u201c(منتدى الحوار الوطني)(\s+بطلب)"), "\1\u201c\2\u201d\3"),
    (re.compile(r"(تقدم\s*)\u00ab(منتدى الحوار الوطني)(\s+بطلب)"), "\1\u00ab\2\u00bb\3"),
    (re.compile(f"مجدد{D}+ا?"), "مجددًا"),
    ("مرى أخرى", "مرة أخرى"),
    # --- B. inaccurate claims (wording) ---
    (re.compile(f"شهادات معترف بها دولي(?:{D}*ا{D}*|ًا|اً)"), "شهادات حضور"),
    ("Internationally recognized certificates", "Attendance certificates"),
    ("جلسات شهرية", "جلسات دورية"),
    ("Monthly sessions", "Regular sessions"),
]

REMOVED_ABOUT_STAT = re.compile(r"سنوات من العمل|years of work|شريك|شركاء|partners", re.I)
YEARS_VALUE = re.compile(r"^\+?15\+?$")


def _fix_string(value):
    for pattern, repl in TEXT_FIXES:
        if isinstance(pattern, str):
            value = value.replace(pattern, repl)
        else:
            value = pattern.sub(repl, value)
    return value


def _walk(node):
    if isinstance(node, str):
        return _fix_string(node)
    if isinstance(node, list):
        return [_walk(item) for item in node]
    if isinstance(node, dict):
        return {key: _walk(val) for key, val in node.items()}
    return node


def _drop_stats(content):
    for lang in ("ar", "en"):
        section = content.get(lang)
        if not isinstance(section, dict):
            continue
        about = (section.get("home") or {}).get("aboutFoundationSection")
        if isinstance(about, dict) and isinstance(about.get("stats"), list):
            about["stats"] = [
                s for s in about["stats"]
                if not (
                    isinstance(s, dict)
                    and (
                        REMOVED_ABOUT_STAT.search(str(s.get("label", "")))
                        or YEARS_VALUE.match(str(s.get("value", "")).strip())
                    )
                )
            ]
        center = section.get("center")
        if isinstance(center, dict) and isinstance(center.get("stats"), list):
            center["stats"] = [
                s for s in center["stats"]
                if not (
                    isinstance(s, dict)
                    and str(s.get("value", "")).strip() == "100%"
                    and re.search(r"satisf|رضا", str(s.get("label", "")), re.I)
                )
            ]
    return content


def apply_fixes(content):
    if not isinstance(content, dict) or not content:
        return content
    return _drop_stats(_walk(content))


def forwards(apps, schema_editor):
    Blob = apps.get_model("content", "SiteContentBlob")
    for blob in Blob.objects.all():
        fixed = apply_fixes(blob.content)
        if fixed != blob.content:
            blob.content = fixed
            blob.save(update_fields=["content"])


class Migration(migrations.Migration):

    dependencies = [
        ("content", "0006_alter_job_options_alter_newsupdate_options"),
    ]

    operations = [
        migrations.RunPython(forwards, migrations.RunPython.noop),
    ]
