"""The smallest world the server accepts as a save."""
import json


def saved_world(family_name="試験", **extra):
    world = {"version": 3, "familyName": family_name, "minutes": 420, "members": [{"role": "父"}], **extra}
    return json.dumps(world).encode()
