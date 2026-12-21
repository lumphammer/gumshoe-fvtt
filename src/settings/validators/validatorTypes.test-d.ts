import type {
  AbilityCategory,
  PresetV1,
} from "@lumphammer/investigator-fvtt-types";
import { describe, expectTypeOf, it } from "vitest";

import type {
  ValidatorAbilityCategories,
  ValidatorAbilityCategoriesInput,
} from "./abilityCategoriesValidator";
import type { ValidatorAbilityLayout } from "./abilityLayoutValidator";
import type { ValidatorCardCategories } from "./cardCategoriesValidator";
import type { ValidatorEquipmentCategories } from "./equipmentCategoriesValidator";
import type { ValidatorInitiativeOrder } from "./initiativeOrderValidator";
import type { ValidatorPersonalDetails } from "./personalDetailsValidator";
import type { ValidatorStats } from "./statsValidator";

// we need to publish types for these settings in an npm package for third
// parties, but on the other hand we also have a zod validator for them, which
// can be used to infer a type. Ideally we would use the inferred type from the
// validator (single source of truth), but that makes it hard to published said
// types without also creating a dependency on zod for the consumers of the
// types. So, we maintain both - but use these type tests to ensure that the zod
// validator and the types are in sync.
//
// these must be `toEqualTypeOf`, not mutual `toExtend`. a missing *optional*
// property passes assignability in both directions, so the mutual form was
// green throughout HI-04, where the stats validator was missing `min`/`max`
// and zod was silently stripping them on import.

describe("statsValidator", () => {
  it("should match the type from the types package", () => {
    expectTypeOf<ValidatorStats>().toEqualTypeOf<PresetV1["pcStats"]>();
    expectTypeOf<ValidatorStats>().toEqualTypeOf<PresetV1["npcStats"]>();
  });
});
describe("personalDetailsValidator", () => {
  it("should match the type from the types package", () => {
    expectTypeOf<ValidatorPersonalDetails>().toEqualTypeOf<
      PresetV1["personalDetails"]
    >();
  });
});
describe("equipmentCategoriesValidator", () => {
  it("should match the type from the types package", () => {
    expectTypeOf<ValidatorEquipmentCategories>().toEqualTypeOf<
      PresetV1["equipmentCategories"]
    >();
  });
});
describe("cardCategoriesValidator", () => {
  it("should match the type from the types package", () => {
    expectTypeOf<ValidatorCardCategories>().toEqualTypeOf<
      PresetV1["cardCategories"]
    >();
  });
});
describe("abilityCategoriesValidator", () => {
  it("should take what the types package allows in a preset", () => {
    expectTypeOf<ValidatorAbilityCategoriesInput>().toEqualTypeOf<
      PresetV1["investigativeAbilityCategories"]
    >();
    expectTypeOf<ValidatorAbilityCategoriesInput>().toEqualTypeOf<
      PresetV1["generalAbilityCategories"]
    >();
  });
  it("should give back the types package's categories", () => {
    expectTypeOf<ValidatorAbilityCategories>().toEqualTypeOf<
      AbilityCategory[]
    >();
  });
});
describe("initiativeOrderValidator", () => {
  it("should match the type from the types package", () => {
    expectTypeOf<ValidatorInitiativeOrder | undefined>().toEqualTypeOf<
      PresetV1["initiativeOrder"]
    >();
  });
});
describe("abilityLayoutValidator", () => {
  it("should match the type from the types package", () => {
    expectTypeOf<ValidatorAbilityLayout | undefined>().toEqualTypeOf<
      PresetV1["investigativeAbilityLayout"]
    >();
    expectTypeOf<ValidatorAbilityLayout | undefined>().toEqualTypeOf<
      PresetV1["generalAbilityLayout"]
    >();
  });
});
