import * as Dialog from '@radix-ui/react-dialog';
import { Folder } from 'iconoir-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import checkInvalidChars from '../../../../global/checks/checkInvalidChars';
import { useAddFileStore } from '../../globalStores/useAddFileStore';
import { useFolderStore } from '../../globalStores/useFolderStore';
import { useProjectStore } from '../../../Project/ProjectConfigGState';
import './AddFile.css';

function getBaseNameWithoutExtension(filePath: string): string {
	const fileName = filePath.split(/[/\\]/).pop() ?? filePath;
	return fileName.replace(/\.[^/.]+$/, '');
}

function AddFile() {
	const { t } = useTranslation();
	const isOpen = useAddFileStore((state) => state.isOpen);
	const close = useAddFileStore((state) => state.close);
	const setOpen = useAddFileStore((state) => state.setOpen);

	const currentProject = useProjectStore((state) => state.currentProject);
	const selectedFolder = useFolderStore((state) => state.selectedFolder);
	const setFocusedFilePath = useFolderStore((state) => state.setFocusedFilePath);

	const [name, setName] = useState('');
	const [sourcePath, setSourcePath] = useState('');
	const [errorMessage, setErrorMessage] = useState<string | null>(null);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [isSelecting, setIsSelecting] = useState(false);

	const reset = () => {
		setName('');
		setSourcePath('');
		setErrorMessage(null);
		setIsSubmitting(false);
		setIsSelecting(false);
	};

	const handleClose = () => {
		reset();
		close();
	};

	const handleSelectFile = async () => {
		if (!window.api?.selectFile) return;
		setIsSelecting(true);
		try {
			const result = await window.api.selectFile(undefined, [
				{ name: 'All Files', extensions: ['*'] },
			]);
			if (result.success && result.path) {
				setSourcePath(result.path);
				setErrorMessage(null);
				if (name.trim() === '') {
					setName(getBaseNameWithoutExtension(result.path));
				}
			}
		} finally {
			setIsSelecting(false);
		}
	};

	const handleSubmit = async () => {
		const trimmedName = name.trim();
		const trimmedSource = sourcePath.trim();
		if (!trimmedName || !trimmedSource || !currentProject || !selectedFolder?.path) return;

		setErrorMessage(null);
		setIsSubmitting(true);

		try {
			const result = await window.api.copyExternalFile(
				trimmedSource,
				selectedFolder.path,
				trimmedName,
				currentProject
			);

			if (result.success) {
				if (result.fileName) {
					setFocusedFilePath(result.fileName);
				}
				handleClose();
			} else if (result.errorCode === 'FILE_EXISTS') {
				setErrorMessage(t('fileAlreadyExists'));
			} else if (result.errorCode === 'SOURCE_NOT_FOUND') {
				setErrorMessage(t('sourceFileNotFound'));
			} else {
				setErrorMessage(result.error ?? t('engine.notifications.error_title'));
			}
		} finally {
			setIsSubmitting(false);
		}
	};

	const trimmedName = name.trim();
	const isNameValid = trimmedName !== '' && checkInvalidChars(trimmedName);
	const isButtonDisabled =
		!currentProject ||
		!selectedFolder?.path ||
		sourcePath.trim() === '' ||
		!isNameValid ||
		isSubmitting ||
		isSelecting;

	return (
		<Dialog.Root
			open={isOpen}
			onOpenChange={(open) => {
				if (!open) {
					handleClose();
				} else {
					setOpen(open);
				}
			}}
		>
			<Dialog.Portal>
				<Dialog.Overlay className="addFile--overlay" onClick={handleClose} />
				<Dialog.Content className="addFile--wrapper" onEscapeKeyDown={handleClose}>
					<div className="addFile--header">
						<Dialog.Title className="addFile--title">{t('addFileTitle')}</Dialog.Title>
						<Dialog.Close asChild>
							<button className="addFile--close" aria-label={t('close')} onClick={handleClose}>
								×
							</button>
						</Dialog.Close>
					</div>
					<div className="addFile--form">
						<div className="addFile--section">
							<label htmlFor="addFileSource" className="addFile--label">
								{t('sourceFile')}
							</label>
							<div className="addFile--input-wrapper">
								<input
									id="addFileSource"
									type="text"
									className="addFile--input addFile--input-path"
									value={sourcePath}
									onChange={(e) => {
										setSourcePath(e.target.value);
										if (errorMessage) setErrorMessage(null);
									}}
									placeholder={t('selectFile')}
								/>
								<button
									type="button"
									className="addFile--input-browse"
									aria-label={t('selectFile')}
									onClick={handleSelectFile}
									disabled={isSelecting || isSubmitting}
								>
									<Folder />
								</button>
							</div>
						</div>

						<div className="addFile--section">
							<label htmlFor="addFileName" className="addFile--label">
								{t('fileName')}
							</label>
							<input
								id="addFileName"
								type="text"
								className={`addFile--input ${name !== '' && !isNameValid ? 'addFile--input-invalid' : ''}`}
								value={name}
								onChange={(e) => {
									setName(e.target.value);
									if (errorMessage) setErrorMessage(null);
								}}
								autoFocus
							/>
						</div>

						<div className="addFile--section">
							<span className="addFile--label">{t('destinationFolder')}</span>
							<span className="addFile--destination">{selectedFolder?.path ?? ''}</span>
						</div>

						{errorMessage && <span className="addFile--error">{errorMessage}</span>}
					</div>

					<div className="addFile--actions">
						<button
							className="addFile--btn addFile--btn-cancel"
							onClick={handleClose}
							disabled={isSubmitting}
						>
							{t('cancel')}
						</button>
						<button
							className="addFile--btn addFile--btn-add"
							onClick={handleSubmit}
							disabled={isButtonDisabled}
						>
							{isSubmitting ? t('adding') : t('add')}
						</button>
					</div>
				</Dialog.Content>
			</Dialog.Portal>
		</Dialog.Root>
	);
}

export default AddFile;
