/**
 * 配置 Schema 类型定义与推导工具
 * - ConfigField：单个配置字段的元数据（类型 / 默认值 / 校验 / 分组 / UI 元数据）
 * - ConfigSchema：分组字段映射
 * - InferConfig：从 schema 推导扁平 AppConfig，类型与规则永不漂移
 */

export type ConfigValue = string | number | boolean

/** 窗口尺寸（仅主进程读写） */
export interface WindowBounds {
  width: number
  height: number
  x?: number
  y?: number
}

export interface ConfigField {
  /** 字段值类型 */
  type: 'string' | 'number' | 'boolean' | 'enum' | 'bounds'
  /** 默认值（bounds 无默认时为 undefined） */
  default?: ConfigValue | WindowBounds
  /** 校验：number 最小值 */
  min?: number
  /** 校验：number 最大值 */
  max?: number
  /** 校验 / UI：enum 可选项（as const 以保留字面量类型） */
  options?: readonly string[]
  /** UI：字段显示名（缺省用字段名） */
  label?: string
  /** UI：补充说明 */
  description?: string
  /** UI：enum 选项显示名映射 */
  optionLabels?: Record<string, string>
  /** UI：number 字段渲染为滑块（配合 min/max） */
  slider?: boolean
  /** UI：滑块的分步档位值（升序）。渲染为档位滑块，当前值吸附到最近档位 */
  steps?: readonly number[]
  /** UI：档位值 → 显示名（如 60000 → '1 分钟'） */
  stepLabels?: Record<number, string>
  /** 仅主进程读写（渲染层不展示、不修改，如 windowBounds） */
  mainOnly?: boolean
  /** 高频写入：走防抖落盘 */
  track?: boolean
}

/** 分组字段映射：{ 分组名: { 字段名: ConfigField } } */
export type ConfigSchema = Record<string, Record<string, ConfigField>>

/** 字段值类型推导 */
export type FieldValue<F extends ConfigField> = F['type'] extends 'enum'
  ? F extends { options: readonly string[] }
    ? F['options'][number]
    : string
  : F['type'] extends 'boolean'
    ? boolean
    : F['type'] extends 'number'
      ? number
      : F['type'] extends 'string'
        ? string
        : F['type'] extends 'bounds'
          ? WindowBounds
          : never

/** 默认值为 undefined 的字段（如 windowBounds）推导为「可为空」 */
type FieldOutput<F extends ConfigField> = F extends { default: undefined }
  ? FieldValue<F> | undefined
  : FieldValue<F>

type UnionToIntersection<U> = (U extends unknown ? (k: U) => void : never) extends (
  k: infer I
) => void
  ? I
  : never

/** 从分组 schema 推导扁平配置类型（合并所有分组的字段） */
export type InferConfig<T extends ConfigSchema> = UnionToIntersection<
  {
    [G in keyof T]: T[G] extends Record<string, ConfigField>
      ? { [K in keyof T[G]]: T[G][K] extends ConfigField ? FieldOutput<T[G][K]> : never }
      : never
  }[keyof T]
>
