export abstract class Field<T, ReadonlyValue extends boolean = boolean> {
  protected readonly defaultValue: T;
  readonly isReadonly: ReadonlyValue;
  value: T;

  constructor(defaultValue: T, isReadonly: ReadonlyValue = false as ReadonlyValue) {
    this.defaultValue = defaultValue;
    this.isReadonly = isReadonly;
    this.value = this.copyDefaultValue();
  }

  reset(_hasURLValues = false): void {
    void _hasURLValues;
    this.value = this.copyDefaultValue();
  }

  abstract parse(inArgs: string): void;
  abstract toURL(): string;

  protected copyDefaultValue(): T {
    return this.defaultValue;
  }
}

export interface BaseFieldConfig {
  readonly?: boolean;
}

export interface StringFieldConfig extends BaseFieldConfig {
  type: 'string';
  default?: string;
}

export interface BooleanFieldConfig extends BaseFieldConfig {
  type: 'boolean';
  default?: boolean;
}

export interface ArrayFieldConfig extends BaseFieldConfig {
  type: 'array';
  default?: string[];
}

export interface NumberFieldConfig extends BaseFieldConfig {
  type: 'number';
  default?: number;
  integer?: boolean;
  min?: number;
  max?: number;
}

export interface ChoiceFieldConfig<T extends string = string> extends BaseFieldConfig {
  type: 'choice';
  values: readonly T[];
  default?: T;
}

export type FieldConfig =
  | StringFieldConfig
  | BooleanFieldConfig
  | ArrayFieldConfig
  | NumberFieldConfig
  | ChoiceFieldConfig
  | Field<unknown>;

export type URLArgsConfig = Record<string, FieldConfig>;

export type FieldValue<T extends FieldConfig> =
  T extends Field<infer Value>
    ? Value
    : T extends StringFieldConfig
      ? string
      : T extends BooleanFieldConfig
        ? boolean
        : T extends ArrayFieldConfig
          ? string[]
          : T extends NumberFieldConfig
            ? number
            : T extends ChoiceFieldConfig<infer Value>
              ? T extends { default: string }
                ? Value
                : Value | ''
              : never;

type IsReadonly<T extends FieldConfig> = T extends { readonly isReadonly: infer Value }
  ? true extends Value
    ? true
    : false
  : T extends { readonly?: infer Value }
    ? true extends Value
      ? true
      : false
    : false;

export type URLArgs<T extends URLArgsConfig> = {
  -readonly [Key in keyof T as IsReadonly<T[Key]> extends true ? never : Key]: FieldValue<T[Key]>;
} & {
  readonly [
    Key in keyof T as IsReadonly<T[Key]> extends true ? Key : never
  ]: import('vue').DeepReadonly<FieldValue<T[Key]>>;
};

export type HasReadonlyField<T extends URLArgsConfig> = true extends {
  [Key in keyof T]: T[Key] extends { readonly isReadonly: infer ReadonlyValue }
    ? true extends ReadonlyValue
      ? true
      : false
    : T[Key] extends { readonly?: infer ReadonlyValue }
      ? true extends ReadonlyValue
        ? true
        : false
      : false;
}[keyof T]
  ? true
  : false;
