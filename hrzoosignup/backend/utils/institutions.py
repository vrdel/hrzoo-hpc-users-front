"""Per-response institution lookups, retaining Model.objects.get semantics."""
from backend import models


class InstitutionLookup:
    def __init__(self):
        self._by_name = None

    def get(self, name):
        if self._by_name is None:
            self._by_name = {}
            for institution in models.CrorisInstitutions.objects.all():
                self._by_name.setdefault(institution.name_short, []).append(institution)
        matches = self._by_name.get(name, [])
        if not matches:
            raise models.CrorisInstitutions.DoesNotExist
        if len(matches) > 1:
            raise models.CrorisInstitutions.MultipleObjectsReturned
        return matches[0]


def serializer_institution(serializer, name):
    # Nested serializers share the root's context, including across list items.
    context = serializer.context
    if 'institution_lookup' not in context:
        context['institution_lookup'] = InstitutionLookup()
    return context['institution_lookup'].get(name)
