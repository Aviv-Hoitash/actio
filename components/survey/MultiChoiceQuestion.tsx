import { Pressable, StyleSheet, Text, View } from 'react-native'
import { LightColors as Colors } from '../../constants/theme'

type Props = {
  options: string[]
  selected: string[]
  onToggle: (value: string) => void
  maxSelections?: number
  optionLabels?: Record<string, string>
}

export function MultiChoiceQuestion({ options, selected, onToggle, maxSelections, optionLabels }: Props) {
  const atLimit = maxSelections !== undefined && selected.length >= maxSelections

  return (
    <View style={styles.container}>
      {options.map((opt) => {
        const active = selected.includes(opt)
        const disabled = atLimit && !active
        return (
          <Pressable
            key={opt}
            style={[styles.option, active && styles.optionActive, disabled && styles.optionDisabled]}
            onPress={() => !disabled && onToggle(opt)}
          >
            <View style={[styles.checkbox, active && styles.checkboxActive]}>
              {active && <Text style={styles.checkmark}>✓</Text>}
            </View>
            <Text style={[styles.label, active && styles.labelActive, disabled && styles.labelDisabled]}>
              {optionLabels?.[opt] ?? opt}
            </Text>
          </Pressable>
        )
      })}
      {maxSelections !== undefined && (
        <Text style={styles.selectionCount}>
          {selected.length} of {maxSelections} selected
        </Text>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  optionDisabled: { opacity: 0.4 },
  labelDisabled: { color: Colors.textMuted },
  selectionCount: {
    fontSize: 12,
    color: Colors.textMuted,
    textAlign: 'right',
    marginTop: 4,
    fontFamily: 'Inter_400Regular',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  optionActive: {
    borderColor: Colors.purple,
    backgroundColor: Colors.purpleLight,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.card,
  },
  checkboxActive: {
    borderColor: Colors.purple,
    backgroundColor: Colors.purple,
  },
  checkmark: { color: '#fff', fontSize: 11, fontFamily: 'Inter_700Bold', lineHeight: 15 },
  label: { fontSize: 16, color: Colors.textPrimary, flex: 1, fontFamily: 'Inter_400Regular' },
  labelActive: { color: Colors.purple, fontFamily: 'Inter_700Bold' },
})
