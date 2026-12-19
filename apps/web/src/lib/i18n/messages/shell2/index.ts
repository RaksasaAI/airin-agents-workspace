import { mergeMessages } from "../../define";
import misc from "./misc";
import misc2 from "./misc2";
import model from "./model";
import model2 from "./model2";
import owner from "./owner";
import owner2 from "./owner2";
import sidebar from "./sidebar";
import sidebar2 from "./sidebar2";
import skill from "./skill";
import skill2 from "./skill2";
import slack from "./slack";
import slack2 from "./slack2";
import telegram from "./telegram";
import telegram2 from "./telegram2";

/** Keys under the `shell2.` prefix (shared components M–Z). */
export default mergeMessages(
  model,
  model2,
  sidebar,
  sidebar2,
  owner,
  owner2,
  skill,
  skill2,
  telegram,
  telegram2,
  slack,
  slack2,
  misc,
  misc2
);
