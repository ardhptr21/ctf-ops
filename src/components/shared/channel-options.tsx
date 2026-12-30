import {
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
} from "@/components/ui/select"
import type { ChannelGroup } from "@/lib/bot/server"

type ChannelOptionsProps = {
  groups: ChannelGroup[]
  emptyOption?: { value: string; label: string }
}

export function ChannelOptions({ groups, emptyOption }: ChannelOptionsProps) {
  return (
    <SelectContent position="popper">
      {emptyOption && (
        <SelectItem value={emptyOption.value}>{emptyOption.label}</SelectItem>
      )}
      {groups.map(({ category, channels }) => (
        <SelectGroup key={category?.id ?? "none"}>
          <SelectLabel>{category?.name ?? "No category"}</SelectLabel>
          {channels.map(({ id, name }) => (
            <SelectItem key={id} value={id} textValue={name}>
              #{name}
            </SelectItem>
          ))}
        </SelectGroup>
      ))}
    </SelectContent>
  )
}
