from unidecode import unidecode
from django.contrib.auth import get_user_model
import re


def only_alnum(s: str) -> str:
    return re.sub(r'\W', '', s)


def username_base(first, last):
    # ASCII convert
    name = only_alnum(unidecode(first.lower()))
    surname = only_alnum(unidecode(last.lower()))
    # take first char of name and first seven from surname
    return name[0] + surname[:7]


def gen_username(first, last):
    username = username_base(first, last)
    existing_usernames = set(
        get_user_model().objects.filter(person_username__startswith=username)
        .values_list('person_username', flat=True)
    )

    candidate = username
    suffix = 1
    while candidate in existing_usernames:
        candidate = f'{username}{suffix}'
        suffix += 1

    return candidate
