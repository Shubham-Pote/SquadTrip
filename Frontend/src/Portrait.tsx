import * as Avatar from "@radix-ui/react-avatar";
import { TRAVELLER_PORTRAITS, type DevUserView } from "../../Shared/types";
import portraits from "./travellers.png";

export function portraitId({ avatarId, userId }: DevUserView) {
  return TRAVELLER_PORTRAITS.find(id => id === avatarId) ??
    TRAVELLER_PORTRAITS.find(id => id === userId) ?? TRAVELLER_PORTRAITS[0];
}

export function Portrait(user: DevUserView) {
  const face = TRAVELLER_PORTRAITS.indexOf(portraitId(user));
  return <Avatar.Root className="avatar" aria-hidden="true">
    <Avatar.Image src={portraits} alt="" style={{
      left: -(face % 3) * 100 + "%", top: -Math.floor(face / 3) * 100 + "%",
    }}/>
    <Avatar.Fallback>{user.name[0]}</Avatar.Fallback>
  </Avatar.Root>;
}
