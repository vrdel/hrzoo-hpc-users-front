import React from 'react';
import Select, { components } from 'react-select';
import CreatableSelect from 'react-select/creatable';


const CustomDropdownIndicator = (props) => {
  return (
    <components.DropdownIndicator {...props}>
      <svg
        height='10'
        width='10'
        viewBox='0 0 4 5'
        aria-hidden="true"
        focusable="false"
        style={{
          display: 'inline-block',
          fill: 'currentColor',
          lineHeight: 1,
          stroke: 'currentColor',
          strokeWidth: 0,
        }}
      >
        <path fill='currentColor' d='M2 0L0 2h4zm0 5L0 3h4z'/>
      </svg>
    </components.DropdownIndicator>
  )
}

const DropdownIndicator = ({ ...props }) => {
  if (props.isDisabled)
    return null

  else return (
    <CustomDropdownIndicator {...props} />
  )
}


export const CustomReactSelect = ({forwardedRef=undefined,
  resourceTypeMultiValue=undefined,
  activeReadOnlyResourceTypeMultiValue=undefined, controlWidth=undefined,
  fontSize=undefined, customPadding=undefined, minHeight=undefined,
  collaboratorsFixedMultiValue=undefined, ...props} ) => {
  const customStyles = {
    menu: provided => ({ ...provided, backgroundColor: 'var(--bs-body-bg)', border: '1px solid var(--bs-border-color)', zIndex: 5 }),
    input: provided => ({ ...provided, color: 'var(--bs-body-color)' }),
    singleValue: provided => ({ ...provided, color: 'var(--bs-body-color)' }),
    placeholder: provided => ({ ...provided, color: 'var(--bs-secondary-color)' }),
    dropdownIndicator: provided => ({ ...provided, color: 'var(--bs-secondary-color)', ':hover': { color: 'var(--bs-body-color)' } }),
    clearIndicator: provided => ({ ...provided, color: 'var(--bs-secondary-color)', ':hover': { color: 'var(--bs-body-color)' } }),
    multiValueLabel: provided => ({ ...provided, color: 'var(--bs-body-color)' }),
    container: (provided, state) => ({
      ...provided,
      minWidth: controlWidth,
    }),
    control: (provided,  state) => ({
      ...provided,
      margin: props.inputgroup ? '-1px' : 0,
      backgroundColor: props.isDisabled ? 'var(--bs-secondary-bg)' : 'var(--bs-body-bg)',
      overflow: 'visible',
      borderRadius: props.inputgroup ? '0 .25rem .25rem 0' : '.25rem',
      fontWeight: 400,
      fontSize: fontSize,
      backgroundClip: 'padding-box',
      textShadow: 'none',
      textAlign: 'start',
      textIndent: 0,
      minHeight: minHeight,
      borderColor: props.error ? '#dc3545' : props.isnew ? '#198754' : props.ismissing ? '#0d6efd' : state.selectProps.menuIsOpen ? '#66afe9' : 'var(--bs-border-color)',
      transition: 'border-color .15s ease-in-out, box-shadow .15s ease-in-out',
      boxShadow: state.selectProps.menuIsOpen ? '0 0 0 .2rem rgba(0, 123, 255, .25)' : 'none',
      ':focus': {
        outline: 0,
      }
    }),
    option: (provided) => ({
      ...provided,
      padding: customPadding ? customPadding : '.25rem 1.5rem',
      cursor: 'pointer',
      whiteSpace: 'nowrap',
      clear: 'both',
      color: 'var(--bs-body-color)',
      backgroundColor: 'transparent',
      ':hover:not(:active)': {
        color: '#fff',
        backgroundColor: '#4a90d9'
      },
      ':active': {
        color: '#fff',
        backgroundColor: '#5a6268'
      },
      ':focus': {
        outline: '5px auto -webkit-focus-ring-color',
      },
    }),
    multiValue: provided => ({ ...provided, backgroundColor: 'var(--hzsi-select-chip-bg)' }),
    multiValueRemove: (provided) => props.isDisabled ? { ...provided, display: 'none' } : provided
  }
  const MultiValueLabel = (props) => {
    return (
      <>
        <components.MultiValueLabel {...props}/>
      </>
    )
  }

  if (resourceTypeMultiValue) {
    const customStyles2 = {
      multiValueLabel: (base) => ({
        ...base,
        backgroundColor: "#feb272",
        color: "#303030",
        fontSize: !fontSize ? "16px" : fontSize,
      }),
      multiValueRemove: (base) => ({
        ...base,
      })
    }

    return (
      <Select
        {...props}
        ref={ forwardedRef ? forwardedRef : null }
        components={{MultiValueLabel, IndicatorSeparator: null, DropdownIndicator}}
        styles={{...customStyles, ...customStyles2}}
      />
    )
  }

  else if (activeReadOnlyResourceTypeMultiValue) {
    const customStyles4 = {
      control: (provided,  state) => ({
      ...provided,
      backgroundColor: 'var(--bs-body-bg)',
      }),
      multiValueLabel: (base) => ({
        ...base,
        backgroundColor: "#feb272",
        color: "#303030",
        fontSize: "16px",
      }),
      multiValueRemove: (base) => ({
        ...base,
      })
    }

    return (
      <Select
        {...props}
        ref={ forwardedRef ? forwardedRef : null }
        components={{MultiValueLabel, IndicatorSeparator: null, DropdownIndicator: null}}
        styles={{...customStyles, ...customStyles4}}
      />
    )
  }
  else if (collaboratorsFixedMultiValue) {
    const customStyles5 = {
      multiValueLabel: (base) => ({
        ...base,
        backgroundColor: 'var(--bs-secondary-bg)',
        // backgroundColor: "#198754",
        // color: "#ffffff",
        color: "var(--bs-body-color)",
        fontSize: fontSize,
      }),
      multiValueRemove: (base) => ({
        ...base,
      })
    }
    return (
      <Select
        {...props}
        ref={ forwardedRef ? forwardedRef : null }
        components={{MultiValueLabel, IndicatorSeparator: null, DropdownIndicator: null}}
        styles={{...customStyles, ...customStyles5}}
      />
    )
  }
  else
    return (
      <Select
        {...props}
        ref={ forwardedRef ? forwardedRef : null }
        components={{IndicatorSeparator: null, DropdownIndicator}}
        styles={customStyles}
      />
    )
}


export const CustomCreatableSelect = ({controlWidth=undefined, fontSize="14px", forwardedRef=undefined, ...props})  => {
  const customStyles = {
    menu: provided => ({ ...provided, backgroundColor: 'var(--bs-body-bg)', border: '1px solid var(--bs-border-color)', zIndex: 5 }),
    input: provided => ({ ...provided, color: 'var(--bs-body-color)' }),
    singleValue: provided => ({ ...provided, color: 'var(--bs-body-color)' }),
    placeholder: provided => ({ ...provided, color: 'var(--bs-secondary-color)' }),
    dropdownIndicator: provided => ({ ...provided, color: 'var(--bs-secondary-color)', ':hover': { color: 'var(--bs-body-color)' } }),
    clearIndicator: provided => ({ ...provided, color: 'var(--bs-secondary-color)', ':hover': { color: 'var(--bs-body-color)' } }),
    multiValueLabel: provided => ({ ...provided, color: 'var(--bs-body-color)' }),
    container: (provided, state) => ({
      ...provided,
      minWidth: controlWidth,
    }),
    control: (provided,  state) => ({
      ...provided,
      margin: props.inputgroup ? '-1px' : 0,
      backgroundColor: props.isDisabled ? 'var(--bs-secondary-bg)' : 'var(--bs-body-bg)',
      overflow: 'visible',
      borderRadius: props.inputgroup ? '0 .25rem .25rem 0' : '.25rem',
      fontSize: fontSize,
      fontWeight: 400,
      backgroundClip: 'padding-box',
      textShadow: 'none',
      textAlign: 'start',
      textIndent: 0,
      borderColor: props.error ? '#dc3545' : props.isnew ? '#198754' : props.ismissing ? '#0d6efd' : state.selectProps.menuIsOpen ? '#66afe9' : 'var(--bs-border-color)',
      transition: 'border-color .15s ease-in-out, box-shadow .15s ease-in-out',
      boxShadow: state.selectProps.menuIsOpen ? '0 0 0 .2rem rgba(0, 123, 255, .25)' : 'none',
      ':focus': {
        outline: 0,
      }
    }),
    option: (provided) => ({
      ...provided,
      padding: '.25rem 1.5rem',
      cursor: 'pointer',
      whiteSpace: 'nowrap',
      clear: 'both',
      color: 'var(--bs-body-color)',
      backgroundColor: 'transparent',
      ':hover:not(:active)': {
        color: '#fff',
        backgroundColor: '#4a90d9'
      },
      ':active': {
        color: '#fff',
        backgroundColor: '#5a6268'
      },
      ':focus': {
        outline: '5px auto -webkit-focus-ring-color',
      },
    }),
    multiValue: provided => ({ ...provided, backgroundColor: 'var(--hzsi-select-chip-bg)' }),
    multiValueRemove: (provided) => props.isDisabled ? { ...provided, display: 'none' } : provided
  }
  const customStyles2 = {
    multiValueLabel: (base) => ({
      ...base,
      backgroundColor: 'var(--bs-secondary-bg)',
      // backgroundColor: "#198754",
      // color: "#ffffff",
      color: "var(--bs-body-color)",
      fontSize: fontSize,
    }),
    multiValueRemove: (base) => ({
      ...base,
    })
  }

  return (
    <CreatableSelect
      {...props}
      ref={ forwardedRef ? forwardedRef : null }
      components={{IndicatorSeparator: null, DropdownIndicator: null}}
      isMulti
      styles={{...customStyles, ...customStyles2}}
    />
  )
}
