import { Pressable, StyleSheet, Text, View } from 'react-native'
import { LightColors as Colors } from '../../constants/theme'

type Props = {
  options: string[]
  selected: string | undefined
  onSelect: (value: string) => void
  optionLabels?: Record<string, string>
}

export function SingleChoiceQuestion({ options, selected, onSelect, optionLabels }: Props) {
  return (
    <View style={styles.container}>
      {options.map((opt) => {
        const active = selected === opt
        return (
          <Pressable
            key={opt}
            style={[styles.option, active && styles.optionActive]}
            onPress={() => onSelect(opt)}
          >
            <View style={[styles.radio, active && styles.radioActive]}>
              {active && <View style={styles.radioDot} />}
            </View>
            <Text style={[styles.label, active && styles.labelActive]}>{optionLabels?.[opt] ?? opt}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { gap: 10 },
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
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: { borderColor: Colors.purple },
  radioDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: Colors.purple,
  },
  label: { fontSize: 16, color: Colors.textPrimary, flex: 1, fontFamily: 'Inter_400Regular' },
  labelActive: { color: Colors.purple, fontFamily: 'Inter_700Bold' },
})
