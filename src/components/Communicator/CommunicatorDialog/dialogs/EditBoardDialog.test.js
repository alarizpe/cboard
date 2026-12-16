import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider, injectIntl } from 'react-intl';

import EditBoardDialog from './EditBoardDialog';
import { isCordova } from '../../../../cordova-util';

let capturedInputImageProps = null;

jest.mock('../../../UI/InputImage', () => ({
  __esModule: true,
  default: (props) => {
    capturedInputImageProps = props;
    return (
      <button
        type="button"
        data-testid="mock-input-image"
        onClick={() => {
          props.setIsLoadingImage(true);
          props.onChange(
            new Blob(['fake-image-bytes'], { type: 'image/png' }),
            'photo.png'
          );
          props.setIsLoadingImage(false);
        }}
      >
        Upload
      </button>
    );
  }
}));

jest.mock('../../../Board/SymbolSearch', () => ({
  __esModule: true,
  default: () => null
}));

jest.mock('../../../../cordova-util', () => ({
  isCordova: jest.fn(() => false)
}));

const EditBoardDialogWithIntl = injectIntl(EditBoardDialog);

const baseBoard = {
  id: 'board-1',
  name: 'Food',
  description: 'Food board',
  caption: '/symbols/mulberry/food.svg'
};

function renderDialog(props = {}) {
  const onUpdateBoard = props.onUpdateBoard || jest.fn().mockResolvedValue();
  const onClose = props.onClose || jest.fn();

  render(
    <IntlProvider locale="en">
      <EditBoardDialogWithIntl
        open
        board={baseBoard}
        onUpdateBoard={onUpdateBoard}
        onClose={onClose}
        {...props}
      />
    </IntlProvider>
  );

  return { onUpdateBoard, onClose };
}

describe('EditBoardDialog', () => {
  beforeEach(() => {
    capturedInputImageProps = null;
    isCordova.mockReturnValue(false);
  });

  test('converts a device image Blob to a data URL for preview and save', async () => {
    const { onUpdateBoard, onClose } = renderDialog();

    expect(typeof capturedInputImageProps.setIsLoadingImage).toBe('function');

    userEvent.click(screen.getByTestId('mock-input-image'));

    await waitFor(() => {
      const img = screen.getByAltText('Food');
      expect(img.getAttribute('src')).toMatch(/^data:image\/png;base64,/);
    });

    const previewSrc = screen.getByAltText('Food').getAttribute('src');

    userEvent.click(screen.getByRole('button', { name: /accept/i }));

    await waitFor(() => {
      expect(onUpdateBoard).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'board-1',
          caption: previewSrc
        })
      );
      expect(onClose).toHaveBeenCalled();
    });
  });

  test('resolves leading-slash captions under Cordova and ignores non-string captions safely', () => {
    isCordova.mockReturnValue(true);

    renderDialog({
      board: { ...baseBoard, caption: '/symbols/mulberry/food.svg' }
    });
    expect(screen.getByAltText('Food').getAttribute('src')).toBe(
      './symbols/mulberry/food.svg'
    );
  });

  test('does not throw under Cordova when caption is a non-string value', () => {
    isCordova.mockReturnValue(true);
    const nonStringCaption = new Blob(['x'], { type: 'image/png' });

    expect(() =>
      renderDialog({
        board: { ...baseBoard, caption: nonStringCaption }
      })
    ).not.toThrow();
  });
});
